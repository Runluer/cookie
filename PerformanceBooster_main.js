/*
	Performance Booster - makes Cookie Clicker lighter on the CPU and GPU without changing how it plays.

	Everything here works at the browser-API level (requestAnimationFrame, innerHTML, canvas drawImage)
	or through the game's mod hooks. No Game.* function is replaced, so mods that rewrite the game's
	source (CCSE and friends) keep working whatever the load order.

	What it does:
	 1. refresh  - the Steam build redraws two hidden canvases on every monitor refresh to stop the Steam
	               overlay flickering, which forces the whole window to be recomposited 60-144 times a second.
	               We only let that run while the overlay is actually open.
	 2. dom      - the game rewrites the HTML of hundreds of elements per second with text identical to what
	               is already there (store names, spell prices, the cookie counter...). Identical rewrites
	               are skipped, which avoids a full layout + repaint every frame.
	 3. cursors  - the ring of cursors around the big cookie is the most expensive thing on the canvas (one
	               draw call per cursor, every frame). Cursors that fall outside the canvas are no longer
	               drawn at all, and the finished ring is kept and reused for the next frame, so its
	               animation updates 15 times a second instead of 30 (configurable, including "every frame").
	 4. bgFps    - while the window is not focused, the game is drawn at a reduced frame rate
	               (game logic still runs at full speed).
	 5. particles - the game has one "Particles" setting for everything. Three extra switches let the cookies
	               that pop out of the big cookie when clicked, the cookies falling in the background, and
	               the Christmas snow and Valentine's hearts, be turned off separately while the rest stays on.
	 6. lumps    - the game fades the sugar lump icon by a minuscule amount on every logic frame, which makes the
	               window get put together again 30 times a second even when nothing is being drawn. The fade
	               is rounded to steps of 1%, so it only changes once in a long while.
	 7. idleMins - after a few minutes without mouse or keyboard input, the game is drawn at the unfocused frame
	               rate even though its window is focused. Any input brings it straight back.

	Profiles: "Off" behaves as if the mod wasn't installed, "All" switches every saving on, "Custom" uses the
	player's own choices. MOD.config holds those choices (and is what gets saved); MOD.active is what is in force.
*/
Game.registerMod('performancebooster',{
	version:5,
	defaults:{profile:1,refresh:1,dom:1,cursors:1,cursorSkip:2,bgFps:10,idleMins:5,lumps:1,clickParticles:1,fallingCookies:1,seasonFall:1},
	off:{refresh:0,dom:0,cursors:0,cursorSkip:1,bgFps:0,idleMins:0,lumps:0,clickParticles:1,fallingCookies:1,seasonFall:1},
	looks:['clickParticles','fallingCookies','seasonFall'],//a matter of taste rather than a saving: "All" leaves these as the player set them
	//profile: 0=Off, 1=Custom, 2=All
	//refresh: 1=only while Steam overlay is open, 0=game default (every monitor frame)
	//cursorSkip: redraw the cursor ring every N frames (1=every frame, identical to vanilla)
	//bgFps: frames per second drawn while unfocused (0=no limit)
	//idleMins: minutes without input before a focused window is drawn at bgFps too (0=never)
	//lumps: 1=sugar lump icon fades in steps of 1%, 0=game default (a new value every logic frame)
	//clickParticles, fallingCookies, seasonFall: 1=as the game's Particles setting says, 0=hidden even when it is on
	init:function(){
		let MOD=this;
		MOD.config=Object.assign({},MOD.defaults);
		MOD.active={};
		MOD.apply();
		MOD.stats={rafHeld:0,domSkipped:0,domWritten:0,ringDrawn:0,ringReused:0,cursorsCulled:0,framesSkipped:0,lumpSkipped:0};
		MOD.overlayOpen=false;

		MOD.initRefresh();
		MOD.initDom();
		MOD.initCursors();
		MOD.initBgFps();
		MOD.initParticles();
		MOD.initLumps();
		MOD.initMenu();
	},
	save:function(){return JSON.stringify(this.config);},
	load:function(str){
		try{
			let data=JSON.parse(str||'{}');
			for (let i in this.defaults){if (typeof data[i]==='number' && isFinite(data[i])) this.config[i]=data[i];}
		}catch(e){}
		if ([0,1,2].indexOf(this.config.profile)==-1) this.config.profile=1;
		this.apply();
	},
	//works out MOD.active from the chosen profile
	apply:function(){
		let MOD=this;
		let profile=MOD.config.profile;
		let from=(profile==0)?MOD.off:(profile==2)?MOD.defaults:MOD.config;
		for (let i in MOD.off){MOD.active[i]=(profile==2 && MOD.looks.indexOf(i)!=-1)?MOD.config[i]:from[i];}
		if (MOD.resumeRefresh) MOD.resumeRefresh();
		if (MOD.armCursors) MOD.armCursors();
	},

	/*=====================================================================================
	1. STEAM OVERLAY ANTI-FLICKER REFRESH
	=======================================================================================*/
	initRefresh:function(){
		let MOD=this;
		let nativeRAF=window.requestAnimationFrame;
		let held=null;//steam.js's refreshEveryFrame callback, when we're holding it back
		let wanted=()=>(!MOD.active.refresh || MOD.overlayOpen);
		window.requestAnimationFrame=function(callback){
			if (callback && callback.name==='refreshEveryFrame' && !wanted())
			{
				held=callback;
				MOD.stats.rafHeld++;
				return 0;
			}
			return nativeRAF.call(window,callback);
		};
		MOD.resumeRefresh=function(){
			if (held && wanted()){let callback=held;held=null;nativeRAF.call(window,callback);}
		};
		if (window.api && window.api.receive)
		{
			window.api.receive('fromMain',function(mes){
				if (mes && mes.id==='overlay'){MOD.overlayOpen=!!mes.data;MOD.resumeRefresh();}
			});
		}
	},

	/*=====================================================================================
	2. SKIP IDENTICAL innerHTML REWRITES
	=======================================================================================*/
	initDom:function(){
		let MOD=this;
		let desc=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');
		if (!desc || !desc.set || !desc.configurable || typeof MutationObserver==='undefined') return;
		let nativeSet=desc.set;
		let cache=new WeakMap();//element -> {html, t} for the last string we wrote into it
		let WINDOW=5000;//only skip when the element is being rewritten repeatedly, not on a one-off after a long while
		let STATEFUL=/<(input|textarea|select|canvas|iframe|video|audio)\b/i;//rewriting these resets state that the HTML string doesn't capture

		//anything else touching an element's subtree makes its cached string stale
		let invalidate=function(node){
			while (node){cache.delete(node);node=node.parentNode;}
		};
		let observer=new MutationObserver(function(records){process(records);});
		let process=function(records){
			for (let i=0;i<records.length;i++)
			{
				let record=records[i];
				//an element's own attributes aren't part of its innerHTML, only of its ancestors'
				invalidate(record.type==='attributes'?record.target.parentNode:record.target);
			}
		};
		observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true});

		Object.defineProperty(Element.prototype,'innerHTML',{
			configurable:true,enumerable:desc.enumerable,get:desc.get,
			set:function(html){
				if (!MOD.active.dom || typeof html!=='string') {cache.delete(this);return nativeSet.call(this,html);}
				let now=Date.now();
				let entry=cache.get(this);
				if (entry)
				{
					//mutations made earlier in this same task haven't been delivered yet; account for them now
					let pending=observer.takeRecords();
					if (pending.length) {process(pending);entry=cache.get(this);}
					if (entry && entry.html===html && now-entry.t<WINDOW && !STATEFUL.test(html))
					{
						entry.t=now;
						MOD.stats.domSkipped++;
						return;
					}
				}
				else process(observer.takeRecords());
				nativeSet.call(this,html);
				MOD.stats.domWritten++;
				observer.takeRecords();//drop the records our own write just produced...
				invalidate(this.parentNode);//...but ancestors did change
				cache.set(this,{html:html,t:now});
			}
		});
	},

	/*=====================================================================================
	3. CURSOR RING
	=======================================================================================*/
	initCursors:function(){
		let MOD=this;
		let proto=CanvasRenderingContext2D.prototype;
		let nativeDraw=(typeof OldCanvasDrawImage==='function')?OldCanvasDrawImage:null;
		if (!nativeDraw) return;

		//the exact code we stand in for; if the game (or another mod) changes it, we step aside
		let expected=[
			"var pic=Pic('cursor.png');",
			"if (showDragon) ctx.globalAlpha=0.25;",
			"var amount=Game.Objects['Cursor'].amount;",
			"if (fancy) w=(Math.sin(Game.T*0.025+(((i+n*12)%25)/25)*Math.PI*2));",
			"if (w>0.997) w=1.5;",
			"else if (w>0.994) w=0.5;",
			"w*=-4;",
			"if (fancy) w+=Math.sin((n+Game.T*0.01)*Math.PI/2)*4;",
			"var y=(140/* *Game.BigCookieSize*/+n*16+w)-16;",
			"var rot=7.2;//(1/50)*360",
			"if (i==0 && fancy) rot-=Game.T*0.1;",
			"if (i%50==0) rot+=7.2/2;",
			"ctx.rotate((rot/360)*Math.PI*2);",
			"ctx.drawImage(pic,0,0,32,32,x,y,32,32);",
		];
		let checkedFunc=null,compatible=false;
		let checkCompatible=function(){
			if (Game.DrawBackground===checkedFunc) return compatible;
			checkedFunc=Game.DrawBackground;
			let src=String(checkedFunc);
			compatible=expected.every(function(bit){return src.indexOf(bit)!=-1;});
			return compatible;
		};

		//our stand-in for cursor.png: a canvas copy, so that we can recognise the ring's draw calls by identity
		//(it still works as a normal image anywhere else)
		let sprite=null,spriteSource=null;
		MOD.armCursors=function(){
			let assets=Game.Loader.assets;
			let current=assets['cursor.png'];
			let want=MOD.active.cursors && checkCompatible();
			if (!want)
			{
				if (sprite && current===sprite) assets['cursor.png']=spriteSource;
				sprite=null;
				return;
			}
			if (current===sprite && sprite) return;
			if (!current || !current.complete || !current.naturalWidth || Game.Loader.assetsLoaded.indexOf('cursor.png')==-1) return;
			spriteSource=current;
			sprite=document.createElement('canvas');
			sprite.width=current.naturalWidth;sprite.height=current.naturalHeight;
			sprite.getContext('2d').drawImage(current,0,0);
			assets['cursor.png']=sprite;
		};

		let layer=document.createElement('canvas');
		let layerCtx=layer.getContext('2d');
		let lastFrame=-1;//Game.drawT of the frame whose ring we've already handled
		let renderedAt=-1e9;//Game.drawT when the layer was last rendered
		let key='';

		//draws the ring into ctx exactly as the game's loop would, minus the cursors that can't be seen; leaves ctx's transform changed
		let renderRing=function(ctx,w,h,ox,oy,amount,fancy){
			let T=Game.T;
			let TAU=Math.PI*2;
			//the transform is built up with the same sequence of rotate() calls as the game makes, so that every
			//cursor lands on exactly the same sub-pixel position (the browser accumulates these in single precision)
			ctx.setTransform(1,0,0,1,0,0);
			ctx.translate(ox,oy);
			let angle=0;
			let culled=0;
			//a 32x32 sprite at (0,y) rotated around the origin stays within this distance of its centre
			let reach=23;
			for (let i=0;i<amount;i++)
			{
				let n=Math.floor(i/50);
				let wv=0;
				if (fancy) wv=(Math.sin(T*0.025+(((i+n*12)%25)/25)*TAU));
				if (wv>0.997) wv=1.5;
				else if (wv>0.994) wv=0.5;
				else wv=0;
				wv*=-4;
				if (fancy) wv+=Math.sin((n+T*0.01)*Math.PI/2)*4;
				let y=(140+n*16+wv)-16;
				let rot=7.2;
				if (i==0 && fancy) rot-=T*0.1;
				if (i%50==0) rot+=7.2/2;
				ctx.rotate((rot/360)*Math.PI*2);
				angle+=(rot/360)*TAU;
				let c=Math.cos(angle),s=Math.sin(angle);
				//centre of the sprite on the canvas
				let cx=ox+c*16-s*(y+16);
				let cy=oy+s*16+c*(y+16);
				if (cx<-reach || cy<-reach || cx>w+reach || cy>h+reach){culled++;continue;}
				nativeDraw.call(ctx,spriteSource,0,0,32,32,0,y,32,32);
			}
			MOD.stats.cursorsCulled=culled;
		};

		MOD._renderRing=renderRing;//exposed for the equivalence test in bench/
		MOD._cursorSource=function(){return spriteSource;};

		let prevDraw=proto.drawImage;//the game's own wrapper (or another mod's)
		proto.drawImage=function(img){
			if (img===sprite && sprite!==null)
			{
				if (this===Game.LeftBackground && arguments.length===9 && compatible)
				{
					//one of the ring's ~1000 calls; draw the whole ring on the first one, ignore the rest
					if (Game.drawT===lastFrame) return;
					lastFrame=Game.drawT;
					let canvas=this.canvas;
					let w=canvas.width,h=canvas.height;
					let ox=Game.cookieOriginX,oy=Game.cookieOriginY;
					let amount=Game.Objects['Cursor'].amount;
					let fancy=Game.prefs.fancy?1:0;
					let skip=fancy?Math.max(1,MOD.active.cursorSkip|0):1e9;//without the fancy setting the ring never moves
					this.save();
					if (skip==1)
					{
						//redrawn every frame anyway: draw straight onto the game's canvas
						renderRing(this,w,h,ox,oy,amount,fancy);
						MOD.stats.ringDrawn++;
					}
					else
					{
						//keep the finished ring in a layer and reuse it for the frames in between
						let newKey=w+'|'+h+'|'+ox+'|'+oy+'|'+amount+'|'+fancy+'|'+(spriteSource?spriteSource.src:'');
						if (newKey!==key || Game.drawT-renderedAt>=skip || Game.drawT<renderedAt)
						{
							key=newKey;renderedAt=Game.drawT;
							if (layer.width!=w || layer.height!=h){layer.width=w;layer.height=h;}
							else {layerCtx.setTransform(1,0,0,1,0,0);layerCtx.clearRect(0,0,w,h);}
							renderRing(layerCtx,w,h,ox,oy,amount,fancy);
							MOD.stats.ringDrawn++;
						}
						else MOD.stats.ringReused++;
						this.setTransform(1,0,0,1,0,0);
						nativeDraw.call(this,layer,0,0);
					}
					this.restore();
					return;
				}
				//some other use of cursor.png: behave exactly as the original image would
				arguments[0]=spriteSource;
			}
			return prevDraw.apply(this,arguments);
		};

		MOD.armCursors();
		//cursor.png may not be loaded yet, and texture mods can swap it later
		Game.registerHook('check',function(){MOD.armCursors();});
		Game.registerHook('draw',function(){if (!sprite) MOD.armCursors();});
	},

	/*=====================================================================================
	4. REDUCED FRAME RATE WHILE UNFOCUSED
	=======================================================================================*/
	initBgFps:function(){
		let MOD=this;
		let pageVisible=(document.visibilityState!=='hidden');
		document.addEventListener('visibilitychange',function(){pageVisible=(document.visibilityState!=='hidden');});
		let lastInput=Date.now();
		let poke=function(){lastInput=Date.now();};
		window.addEventListener('mousemove',poke,true);
		window.addEventListener('mousedown',poke,true);
		window.addEventListener('wheel',poke,true);
		window.addEventListener('keydown',poke,true);
		let lastDraw=0;
		//Game.Loop only calls Game.Draw when Game.visible is set; we decide that at the end of each logic frame
		Game.registerHook('logic',function(){
			if (Game.catchupLogic) return;//only the first logic call of a loop iteration decides
			let draw=pageVisible;
			let fps=MOD.active.bgFps;
			if (draw && fps>0 && fps<Game.fps && !MOD.overlayOpen && Game.AscendTimer==0 && Game.ReincarnateTimer==0)
			{
				let now=Date.now();
				let focused=(typeof WindowFocus!=='undefined' && typeof App!=='undefined' && App)?WindowFocus:document.hasFocus();
				//unfocused, or focused but left alone for a while
				let idle=MOD.active.idleMins;
				if (focused?(idle>0 && now-lastInput>idle*60000):(now-lastInput>2000))
				{
					if (now-lastDraw<1000/fps-8) {draw=false;MOD.stats.framesSkipped++;}
					else lastDraw=now;
				}
			}
			Game.visible=draw;
		});
	},

	/*=====================================================================================
	5. SEPARATE PARTICLE SWITCHES
	=======================================================================================*/
	initParticles:function(){
		let MOD=this;
		//the cookie that pops out of the big cookie on a click; the 'click' hook runs straight after the game adds it
		Game.registerHook('click',function(){
			if (MOD.active.clickParticles) return;
			//it starts at the mouse; the game treats a coordinate of 0 as "not given" and picks its own
			let x=Game.mouseX,y=Game.mouseY||-64;
			for (let i=0;i<Game.particlesN;i++)
			{
				let me=Game.particles[i];
				if (me.life==0 && me.z==2 && !me.text && me.dur==1 && (me.x==x || !x) && me.y==y) me.life=-1;
			}
		});
		//falling cookies are the only particles on layer 0 (one per click, and up to 10 a second from CpS);
		//the 'logic' hook runs after the game adds them and before anything is drawn
		Game.registerHook('logic',function(){
			if (MOD.active.fallingCookies) return;
			for (let i=0;i<Game.particlesN;i++)
			{
				let me=Game.particles[i];
				if (me.life!=-1 && me.z==0 && !me.text) me.life=-1;
			}
		});
		//the scrolling sheet of cookies behind them is tiled across the whole canvas every frame, and so are the
		//snow and hearts that fall over it during Christmas and Valentine's
		let proto=CanvasRenderingContext2D.prototype;
		let prevFill=proto.fillPattern;
		if (typeof prevFill!=='function') return;
		proto.fillPattern=function(img){
			if ((!MOD.active.fallingCookies || !MOD.active.seasonFall) && this===Game.LeftBackground && img)
			{
				let assets=Game.Loader.assets;
				if (!MOD.active.fallingCookies && (img===assets['cookieShower1.png'] || img===assets['cookieShower2.png'] || img===assets['cookieShower3.png'])) return;
				if (!MOD.active.seasonFall && (img===assets['snow2.jpg'] || img===assets['heartStorm.png'])) return;
			}
			return prevFill.apply(this,arguments);
		};
	},

	/*=====================================================================================
	6. SUGAR LUMP ICON
	=======================================================================================*/
	initLumps:function(){
		let MOD=this;
		let hooked=null;
		//Game.doLumps sets this one element's opacity on every logic frame; we stand in for that property on its style object only
		let hook=function(){
			let el=l('lumpsIcon2');
			if (!el || el===hooked) return;
			let style=el.style;
			let last=null;
			try{
				Object.defineProperty(style,'opacity',{
					configurable:true,enumerable:true,
					get:function(){return style.getPropertyValue('opacity');},
					set:function(value){
						if (MOD.active.lumps && typeof value==='number')
						{
							value=Math.round(value*100)/100;
							if (value===last) {MOD.stats.lumpSkipped++;return;}
						}
						last=value;
						style.setProperty('opacity',value);
					}
				});
				hooked=el;
			}catch(e){}
		};
		hook();
		Game.registerHook('check',hook);//in case the element isn't there yet, or gets replaced
	},

	/*=====================================================================================
	OPTIONS MENU
	=======================================================================================*/
	initMenu:function(){
		let MOD=this;
		//written the same way as the game's own settings so the block looks like part of the menu: one button per
		//setting with its state in the button text, then a short note in brackets in a <label>
		let button=function(key,value,text,dim){
			return '<a class="smallFancyButton prefButton option'+(dim?' off':'')+'" '+Game.clickStr+'="Game.mods[\'performancebooster\'].set(\''+key+'\','+value+');PlaySound(\'snd/tick.mp3\');">'+text+'</a>';
		};
		let toggle=function(key,name,note){
			let on=MOD.active[key]?1:0;
			return button(key,on?0:1,name+' '+(on?loc("ON"):loc("OFF")),!on)+'<label>('+note+')</label><br>';
		};
		//a setting with more than two values: each click moves on to the next one
		let cycle=function(key,name,values,labels,note){
			let now=(key=='profile')?MOD.config[key]:MOD.active[key];
			let at=values.indexOf(now);
			if (at==-1) return button(key,values[0],name+': '+now)+'<label>('+note+')</label><br>';
			return button(key,values[(at+1)%values.length],name+': '+labels[at])+'<label>('+note+')</label><br>';
		};
		MOD.menuHTML=function(){
			let s=MOD.stats;
			return '<div class="block" id="performanceBoosterMenu" style="padding:0px;margin:8px 4px;"><div class="subsection" style="padding:0px;">'+
				'<div class="title">Performance Booster</div><div class="listing">'+
				cycle('profile','Profile',[0,1,2],['Off','Custom','All'],'Off: as if the mod wasn\'t installed; All: every saving switched on; Custom: your own choices below')+
				toggle('refresh','Lazy overlay refresh','only redraws the whole window every monitor frame while the Steam overlay is open; turn off if the overlay flickers')+
				toggle('dom','Skip unchanged text','stops the game rewriting interface text that hasn\'t changed')+
				toggle('cursors','Faster cursor ring','skips the cursors around the big cookie that are off-screen, and enables the setting below')+
				cycle('cursorSkip','Ring redraw',[1,2,3],['1 in 1','1 in 2','1 in 3'],'how many frames the cursor ring is redrawn on; 1 in 1 is the same as the base game')+
				cycle('bgFps','Background FPS',[0,15,10,5,1],['no cap','15','10','5','1'],'frames per second drawn while the game window is not focused')+
				cycle('idleMins','Idle after',[0,1,2,5,10],['never','1 minute','2 minutes','5 minutes','10 minutes'],'also uses the background FPS when you haven\'t touched the mouse or keyboard for this long; any input brings it straight back')+
				toggle('lumps','Steady sugar lump','fades the sugar lump icon in steps of 1% instead of a tiny amount every frame, which kept the window busy even in the background')+
				toggle('clickParticles','Click particles','cookies that pop out of the big cookie when you click it; needs Particles on')+
				toggle('fallingCookies','Falling cookies','cookies falling down in the background; needs Particles on')+
				toggle('seasonFall','Snow and hearts','snow falling during Christmas and hearts during Valentine\'s; needs Particles on')+
				'<label>(this session: '+Beautify(s.domSkipped)+' text rewrites skipped, '+Beautify(s.framesSkipped)+' background or idle frames skipped, '+s.cursorsCulled+' off-screen cursors not drawn per frame)</label>'+
				'</div></div></div>';
		};
		MOD.set=function(key,value){
			if (key!='profile') MOD.config.profile=1;
			MOD.config[key]=value;
			MOD.apply();
			let el=l('performanceBoosterMenu');
			if (el) el.outerHTML=MOD.menuHTML();
		};
		//the options menu is rebuilt from scratch by the game (on opening it, and every 5 seconds while it's open);
		//put our block back straight after each rebuild, before the browser gets to paint the menu without it
		let inject=function(){
			if (Game.onMenu!='prefs' || l('performanceBoosterMenu')) return;
			let menu=l('menu');
			if (!menu) return;
			let blocks=menu.getElementsByClassName('block');
			if (blocks.length) blocks[blocks.length-1].insertAdjacentHTML('afterend',MOD.menuHTML());
			else menu.insertAdjacentHTML('beforeend',MOD.menuHTML());
		};
		if (l('menu') && typeof MutationObserver!=='undefined') new MutationObserver(inject).observe(l('menu'),{childList:true});
		else Game.registerHook('draw',inject);
		inject();
	},
});

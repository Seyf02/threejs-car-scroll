import{A as e,B as t,C as n,D as r,E as i,F as a,G as o,H as s,I as c,K as l,L as u,M as d,N as f,O as p,P as m,S as h,T as g,U as _,V as v,W as y,_ as b,a as x,b as S,c as C,d as w,f as T,g as E,h as ee,i as D,j as te,k as ne,l as re,m as ie,n as ae,o as oe,p as se,q as O,r as ce,s as le,t as ue,u as de,v as k,w as A,x as fe,y as j,z as pe}from"./engine-oSIvteTf.js";var M={name:`CopyShader`,uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`},N=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error(`THREE.Pass: .render() must be implemented in derived pass.`)}dispose(){}},me=new r(-1,1,1,-1,0,1),P=new class extends re{constructor(){super(),this.setAttribute(`position`,new E([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute(`uv`,new E([0,2,0,0,2,0],2))}},F=class{constructor(e){this._mesh=new n(P,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,me)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}},I=class extends N{constructor(e,n=`tDiffuse`){super(),this.textureID=n,this.uniforms=null,this.material=null,e instanceof t?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=_.clone(e.uniforms),this.material=new t({name:e.name===void 0?`unspecified`:e.name,defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this._fsQuad=new F(this.material)}render(e,t,n){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=n.texture),this._fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}},he=class extends N{constructor(e,t){super(),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,n){let r=e.getContext(),i=e.state;i.buffers.color.setMask(!1),i.buffers.depth.setMask(!1),i.buffers.color.setLocked(!0),i.buffers.depth.setLocked(!0);let a,o;this.inverse?(a=0,o=1):(a=1,o=0),i.buffers.stencil.setTest(!0),i.buffers.stencil.setOp(r.REPLACE,r.REPLACE,r.REPLACE),i.buffers.stencil.setFunc(r.ALWAYS,a,0xffffffff),i.buffers.stencil.setClear(o),i.buffers.stencil.setLocked(!0),e.setRenderTarget(n),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),i.buffers.color.setLocked(!1),i.buffers.depth.setLocked(!1),i.buffers.color.setMask(!0),i.buffers.depth.setMask(!0),i.buffers.stencil.setLocked(!1),i.buffers.stencil.setFunc(r.EQUAL,1,0xffffffff),i.buffers.stencil.setOp(r.KEEP,r.KEEP,r.KEEP),i.buffers.stencil.setLocked(!0)}},ge=class extends N{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}},_e=class{constructor(e,t){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),t===void 0){let n=e.getSize(new y);this._width=n.width,this._height=n.height,t=new O(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:j}),t.texture.name=`EffectComposer.rt1`}else this._width=t.width,this._height=t.height;this.renderTarget1=t,this.renderTarget2=t.clone(),this.renderTarget2.texture.name=`EffectComposer.rt2`,this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new I(M),this.copyPass.material.blending=0,this.timer=new v}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);t!==-1&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){this.timer.update(),e===void 0&&(e=this.timer.getDelta());let t=this.renderer.getRenderTarget(),n=!1;for(let t=0,r=this.passes.length;t<r;t++){let r=this.passes[t];if(r.enabled!==!1){if(r.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(t),r.render(this.renderer,this.writeBuffer,this.readBuffer,e,n),r.needsSwap){if(n){let t=this.renderer.getContext(),n=this.renderer.state.buffers.stencil;n.setFunc(t.NOTEQUAL,1,0xffffffff),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),n.setFunc(t.EQUAL,1,0xffffffff)}this.swapBuffers()}he!==void 0&&(r instanceof he?n=!0:r instanceof ge&&(n=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(e===void 0){let t=this.renderer.getSize(new y);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let n=this._width*this._pixelRatio,r=this._height*this._pixelRatio;this.renderTarget1.setSize(n,r),this.renderTarget2.setSize(n,r);for(let e=0;e<this.passes.length;e++)this.passes[e].setSize(n,r)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}},ve=class extends N{constructor(e,t,n=null,r=null,i=null){super(),this.scene=e,this.camera=t,this.overrideMaterial=n,this.clearColor=r,this.clearAlpha=i,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new T}render(e,t,n){let r=e.autoClear;e.autoClear=!1;let i,a;this.overrideMaterial!==null&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(i=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==1&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:n),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(i),this.overrideMaterial!==null&&(this.scene.overrideMaterial=a),e.autoClear=r}},ye={name:`LuminosityHighPassShader`,uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new T(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`},be=class e extends N{constructor(e,n=1,r,i){super(),this.strength=n,this.radius=r,this.threshold=i,this.resolution=e===void 0?new y(256,256):new y(e.x,e.y),this.clearColor=new T(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let a=Math.round(this.resolution.x/2),s=Math.round(this.resolution.y/2);this.renderTargetBright=new O(a,s,{type:j,depthBuffer:!1}),this.renderTargetBright.texture.name=`UnrealBloomPass.bright`,this.renderTargetBright.texture.generateMipmaps=!1;for(let e=0;e<this.nMips;e++){let t=new O(a,s,{type:j,depthBuffer:!1});t.texture.name=`UnrealBloomPass.h`+e,t.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(t);let n=new O(a,s,{type:j,depthBuffer:!1});n.texture.name=`UnrealBloomPass.v`+e,n.texture.generateMipmaps=!1,this.renderTargetsVertical.push(n),a=Math.round(a/2),s=Math.round(s/2)}let c=ye;this.highPassUniforms=_.clone(c.uniforms),this.highPassUniforms.luminosityThreshold.value=i,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new t({uniforms:this.highPassUniforms,vertexShader:c.vertexShader,fragmentShader:c.fragmentShader}),this.separableBlurMaterials=[];let l=[6,10,14,18,22];a=Math.round(this.resolution.x/2),s=Math.round(this.resolution.y/2);for(let e=0;e<this.nMips;e++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(l[e])),this.separableBlurMaterials[e].uniforms.invSize.value=new y(1/a,1/s),a=Math.round(a/2),s=Math.round(s/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=n,this.compositeMaterial.uniforms.bloomRadius.value=.1;let u=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=u,this.bloomTintColors=[new o(1,1,1),new o(1,1,1),new o(1,1,1),new o(1,1,1),new o(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=_.clone(M.uniforms),this.blendMaterial=new t({uniforms:this.copyUniforms,vertexShader:M.vertexShader,fragmentShader:M.fragmentShader,premultipliedAlpha:!0,blending:2,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new T,this._oldClearAlpha=1,this._basic=new A,this._fsQuad=new F(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(e,t){let n=Math.round(e/2),r=Math.round(t/2);this.renderTargetBright.setSize(n,r);for(let e=0;e<this.nMips;e++)this.renderTargetsHorizontal[e].setSize(n,r),this.renderTargetsVertical[e].setSize(n,r),this.separableBlurMaterials[e].uniforms.invSize.value=new y(1/n,1/r),n=Math.round(n/2),r=Math.round(r/2)}render(t,n,r,i,a){t.getClearColor(this._oldClearColor),this._oldClearAlpha=t.getClearAlpha();let o=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),a&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=r.texture,t.setRenderTarget(null),t.clear(),this._fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this._fsQuad.render(t);let s=this.renderTargetBright;for(let n=0;n<this.nMips;n++)this._fsQuad.material=this.separableBlurMaterials[n],this.separableBlurMaterials[n].uniforms.colorTexture.value=s.texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[n]),t.clear(),this._fsQuad.render(t),this.separableBlurMaterials[n].uniforms.colorTexture.value=this.renderTargetsHorizontal[n].texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[n]),t.clear(),this._fsQuad.render(t),s=this.renderTargetsVertical[n];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this._fsQuad.render(t),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(r),this._fsQuad.render(t)),t.setClearColor(this._oldClearColor,this._oldClearAlpha),t.autoClear=o}_getSeparableBlurMaterial(e){let n=[],r=e/3;for(let t=0;t<e;t++)n.push(.39894*Math.exp(-.5*t*t/(r*r))/r);let i=[],a=[];for(let t=1;t<e;t+=2){let r=n[t],o=t+1<e?n[t+1]:0,s=r+o;i.push((t*r+(t+1)*o)/s),a.push(s)}return new t({defines:{KERNEL_PAIRS:i.length},uniforms:{colorTexture:{value:null},invSize:{value:new y(.5,.5)},direction:{value:new y(.5,.5)},centerWeight:{value:n[0]},gaussianOffsets:{value:i},gaussianWeights:{value:a}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(e){return new t({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}};be.BlurDirectionX=new y(1,0),be.BlurDirectionY=new y(0,1);var L={name:`OutputShader`,uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`},xe=class extends N{constructor(){super(),this.isOutputPass=!0,this.uniforms=_.clone(L.uniforms),this.material=new m({name:L.name,uniforms:this.uniforms,vertexShader:L.vertexShader,fragmentShader:L.fragmentShader}),this._fsQuad=new F(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,t,n){this.uniforms.tDiffuse.value=n.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},se.getTransfer(this._outputColorSpace)===`srgb`&&(this.material.defines.SRGB_TRANSFER=``),this._toneMapping===1?this.material.defines.LINEAR_TONE_MAPPING=``:this._toneMapping===2?this.material.defines.REINHARD_TONE_MAPPING=``:this._toneMapping===3?this.material.defines.CINEON_TONE_MAPPING=``:this._toneMapping===4?this.material.defines.ACES_FILMIC_TONE_MAPPING=``:this._toneMapping===6?this.material.defines.AGX_TONE_MAPPING=``:this._toneMapping===7?this.material.defines.NEUTRAL_TONE_MAPPING=``:this._toneMapping===5&&(this.material.defines.CUSTOM_TONE_MAPPING=``),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this._fsQuad.render(e)):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this._fsQuad.render(e))}dispose(){this.material.dispose(),this._fsQuad.dispose()}},Se=class e extends n{constructor(n,r={}){super(n),this.isReflector=!0,this.type=`Reflector`,this.forceUpdate=!1,this._reflectionCameras=new WeakMap;let i=this,a=r.color===void 0?new T(8355711):new T(r.color),s=r.textureWidth||512,c=r.textureHeight||512,u=r.clipBias||0,d=r.shader||e.ReflectorShader,f=r.multisample===void 0?4:r.multisample,p=new ne,m=new o,g=new o,v=new o,y=new h,b=new o(0,0,-1),x=new l,S=new o,C=new o,w=new l,E=new h,ee=new O(s,c,{samples:f,type:j}),D=new t({name:d.name===void 0?`unspecified`:d.name,uniforms:_.clone(d.uniforms),fragmentShader:d.fragmentShader,vertexShader:d.vertexShader});D.uniforms.tDiffuse.value=ee.texture,D.uniforms.color.value=a,D.uniforms.textureMatrix.value=E,this.material=D,this.onBeforeRender=function(e,t,n){let r=this.getReflectionCamera(n);if(g.setFromMatrixPosition(i.matrixWorld),v.setFromMatrixPosition(n.matrixWorld),y.extractRotation(i.matrixWorld),m.set(0,0,1),m.applyMatrix4(y),S.subVectors(g,v),S.dot(m)>0&&this.forceUpdate===!1)return;S.reflect(m).negate(),S.add(g),y.extractRotation(n.matrixWorld),b.set(0,0,-1),b.applyMatrix4(y),b.add(v),C.subVectors(g,b),C.reflect(m).negate(),C.add(g),r.position.copy(S),r.up.set(0,1,0),r.up.applyMatrix4(y),r.up.reflect(m),r.lookAt(C),r.far=n.far,r.updateMatrixWorld(),r.projectionMatrix.copy(n.projectionMatrix),r.projectionMatrix.elements[8]*=-1,r.projectionMatrix.elements[12]*=-1,E.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),E.multiply(r.projectionMatrix),E.multiply(r.matrixWorldInverse),E.multiply(i.matrixWorld),p.setFromNormalAndCoplanarPoint(m,g),p.applyMatrix4(r.matrixWorldInverse),x.set(p.normal.x,p.normal.y,p.normal.z,p.constant);let a=r.projectionMatrix;r.isOrthographicCamera?(w.x=(Math.sign(x.x)+a.elements[8])/a.elements[0],w.y=(Math.sign(x.y)+a.elements[9])/a.elements[5],w.z=-n.far,w.w=1):(w.x=(Math.sign(x.x)+a.elements[8])/a.elements[0],w.y=(Math.sign(x.y)+a.elements[9])/a.elements[5],w.z=-1,w.w=(1+a.elements[10])/a.elements[14]),x.multiplyScalar(2/x.dot(w)),a.elements[2]=x.x,a.elements[6]=x.y,r.isOrthographicCamera?(a.elements[10]=x.z-u,a.elements[14]=x.w-1):(a.elements[10]=x.z+1-u,a.elements[14]=x.w),i.visible=!1;let o=e.getRenderTarget(),s=e.xr.enabled,c=e.shadowMap.autoUpdate;e.xr.enabled=!1,e.shadowMap.autoUpdate=!1,e.setRenderTarget(ee),e.state.buffers.depth.setMask(!0),e.autoClear===!1&&e.clear(),e.render(t,r),e.xr.enabled=s,e.shadowMap.autoUpdate=c,e.setRenderTarget(o);let l=n.viewport;l!==void 0&&e.state.viewport(l),i.visible=!0,this.forceUpdate=!1},this.getRenderTarget=function(){return ee},this.dispose=function(){ee.dispose(),i.material.dispose()},this.getReflectionCamera=function(e){let t=this._reflectionCameras.get(e);return t===void 0&&(t=e.clone(),this._reflectionCameras.set(e,t)),t}}};Se.ReflectorShader={name:`ReflectorShader`,uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null}},vertexShader:`
		uniform mat4 textureMatrix;
		varying vec4 vUv;

		#include <common>
		#include <logdepthbuf_pars_vertex>

		void main() {

			vUv = textureMatrix * vec4( position, 1.0 );

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

			#include <logdepthbuf_vertex>

		}`,fragmentShader:`
		uniform vec3 color;
		uniform sampler2D tDiffuse;
		varying vec4 vUv;

		#include <logdepthbuf_pars_fragment>

		float blendOverlay( float base, float blend ) {

			return( base < 0.5 ? ( 2.0 * base * blend ) : ( 1.0 - 2.0 * ( 1.0 - base ) * ( 1.0 - blend ) ) );

		}

		vec3 blendOverlay( vec3 base, vec3 blend ) {

			return vec3( blendOverlay( base.r, blend.r ), blendOverlay( base.g, blend.g ), blendOverlay( base.b, blend.b ) );

		}

		void main() {

			#include <logdepthbuf_fragment>

			vec4 base = texture2DProj( tDiffuse, vUv );
			gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>

		}`};var Ce=-9.6,we=3.3,Te=34,Ee=460811,De=Math.PI/180;function Oe(e){let t=new D;t.traverse(e=>{e.isMesh&&e.material?.isMeshBasicMaterial&&e.position.y>19&&e.material.color.multiplyScalar(.3)});let r=new le,i=(e,i,a,o)=>{let s=new n(r,new A({color:new T(e).multiplyScalar(i)}));return s.position.set(...a),s.scale.set(...o),t.add(s),s};i(0xffffff,16,[0,23,-2.2],[26,.12,.5]),i(0xffffff,16,[0,23,2.2],[26,.12,.5]),i(0xff5a36,9,[-14.5,6,-6],[.1,3,9]),i(8378111,6,[14.5,5,6],[.1,2.5,8]);let a=new x(e),o=a.fromScene(t,.035).texture;return t.traverse(e=>{e.isMesh&&e.material!==void 0&&e.geometry===r&&e.material.dispose()}),t.dispose(),a.dispose(),r.dispose(),o}function ke(){let e=document.createElement(`canvas`);e.width=e.height=512;let t=e.getContext(`2d`);t.fillStyle=`#16181d`,t.fillRect(0,0,512,512);let n=t.getImageData(0,0,512,512);for(let e=0;e<n.data.length;e+=4){let t=(Math.random()-.5)*10;n.data[e]+=t,n.data[e+1]+=t,n.data[e+2]+=t}t.putImageData(n,0,0),t.strokeStyle=`rgba(255,255,255,0.07)`,t.lineWidth=2,t.strokeRect(1,1,510,510);let r=new de(e);return r.wrapS=r.wrapT=a,r.repeat.set(14,14),r.colorSpace=u,r.anisotropy=4,r}var Ae={name:`PlatformReflector`,uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},uStrength:{value:.55},uRadius:{value:we},uBlur:{value:.0035}},vertexShader:`
    uniform mat4 textureMatrix;
    varying vec4 vUv; varying vec2 vP;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vP = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
    }`,fragmentShader:`
    uniform vec3 color; uniform sampler2D tDiffuse;
    uniform float uStrength; uniform float uRadius; uniform float uBlur;
    varying vec4 vUv; varying vec2 vP;
    #include <logdepthbuf_pars_fragment>
    void main() {
      #include <logdepthbuf_fragment>
      float b = uBlur * vUv.w;
      vec3 r = texture2DProj(tDiffuse, vUv).rgb * 0.36;
      r += texture2DProj(tDiffuse, vUv + vec4( b, 0.0, 0.0, 0.0)).rgb * 0.16;
      r += texture2DProj(tDiffuse, vUv + vec4(-b, 0.0, 0.0, 0.0)).rgb * 0.16;
      r += texture2DProj(tDiffuse, vUv + vec4(0.0,  b, 0.0, 0.0)).rgb * 0.16;
      r += texture2DProj(tDiffuse, vUv + vec4(0.0, -b, 0.0, 0.0)).rgb * 0.16;
      float d = length(vP) / uRadius;
      float rings = 0.82 + 0.18 * smoothstep(0.0, 0.08, abs(fract(d * 9.0) - 0.5));
      float fade = 1.0 - smoothstep(0.55, 1.0, d) * 0.65;
      vec3 base = color * (0.75 + 0.25 * (1.0 - d));
      gl_FragColor = vec4(base + r * uStrength * fade * rings, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`};function je(e,n){return new t({transparent:!0,depthWrite:!1,blending:2,side:2,forceSinglePass:!0,uniforms:{uI:{value:1},uColor:{value:new T(e)},uS:{value:n}},vertexShader:`
      varying float vA; varying vec3 vN; varying vec3 vV;
      void main(){ vA = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,fragmentShader:`
      uniform float uI; uniform float uS; uniform vec3 uColor; varying float vA; varying vec3 vN; varying vec3 vV;
      void main(){ float e = pow(abs(dot(vN, vV)), 2.0); float a = smoothstep(0.0, 0.7, vA) * smoothstep(1.0, 0.85, vA);
        gl_FragColor = vec4(uColor * e * a * uI * uS, 1.0); }`})}function Me(){return new t({transparent:!0,depthWrite:!1,blending:2,uniforms:{uOff:{value:0},uI:{value:0},uWarm:{value:new T(0xff4d2e)},uCool:{value:new T(0xbfd8ff)}},vertexShader:`
      varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,fragmentShader:`
      uniform float uOff; uniform float uI; uniform vec3 uWarm; uniform vec3 uCool; varying vec2 vP;
      float h1(float n){ return fract(sin(n * 91.345) * 43758.5453); }
      void main(){
        float lanes = 5.0;
        float L = floor(vP.y * lanes);
        float w = fract(vP.y * lanes);
        float hr = h1(L);
        float line = 1.0 - smoothstep(0.0, 0.07 + 0.05 * hr, abs(w - 0.5));
        float x = vP.x * (0.045 + 0.03 * hr) + uOff * (0.35 + 0.5 * hr) + hr * 17.0;
        float s = fract(x);
        float streak = smoothstep(0.0, 0.55, s) * (1.0 - smoothstep(0.55, 0.6, s));
        float on = step(0.42, h1(L + 3.7));
        float r = length(vP);
        float fade = (1.0 - smoothstep(5.0, 15.0, r)) * (0.35 + 0.65 * smoothstep(2.6, 3.6, r));
        vec3 col = mix(uCool, uWarm, step(0.72, hr));
        gl_FragColor = vec4(col * line * streak * on * fade * uI * 1.6, 1.0);
      }`})}async function R(t,{mobile:a=!1,reduced:l=!1}={}){let m={toplamMs:0,adimlar:{}},h=()=>globalThis.scheduler?.yield?globalThis.scheduler.yield():new Promise(e=>setTimeout(e,0));function _(e,t,n){let r=m.adimlar[e]??={basMs:Math.round(performance.now()-t),toplamMs:0,enUzunMs:0,dilim:0,is:0};r.toplamMs=+(r.toplamMs+t).toFixed(1),r.enUzunMs=Math.max(r.enUzunMs,+t.toFixed(1)),r.dilim++,r.is+=n}let v=performance.now(),x=async e=>{_(e,performance.now()-v,1),await h(),v=performance.now()},D=new oe({canvas:t,antialias:!1,powerPreference:`high-performance`,stencil:!1}),ne=Math.min(window.devicePixelRatio||1,a?1.3:1.75),se={dpr:ne,refl:.5,bloomRes:a?.35:.5,samples:a?0:4,bloom:!0},de=[{},{samples:Math.min(se.samples,2)},{dpr:Math.min(ne,1)},{dpr:Math.min(ne,.85)},{refl:.25,bloomRes:a?.25:.35},{bloom:!1}],M=e=>{let t={...se};for(let n=1;n<=e;n++)Object.assign(t,de[n]);return t},N={...se},me=0;D.setPixelRatio(N.dpr),D.toneMapping=4,D.toneMappingExposure=1,D.outputColorSpace=u;let P=new pe;P.background=new T(Ee),P.fog=new b(Ee,.042),P.environment=Oe(D),P.environmentIntensity=.7,await x(`kurulum-ortam`);let F=new p(30,1,.1,140),I=new k;P.add(I);let he=new ee(0xffffff,.7);he.position.set(4,9,6);let ge=new i;I.add(ge),he.target=ge,I.add(he);let ye=new S(7317718,2755077,.35);I.add(ye);let L=new k;P.add(L);let R=new k;L.add(R);let z=null,Ne=new w(we,96);if(!a)z=new Se(Ne,{clipBias:.003,textureWidth:512,textureHeight:512,color:658190,shader:Ae,multisample:0}),z.rotation.x=-Math.PI/2,R.add(z);else{let e=new n(Ne,new g({color:724241,metalness:.7,roughness:.26}));e.rotation.x=-Math.PI/2,R.add(e)}let Pe=new T(0xff4d2e),Fe=new A({color:Pe.clone().multiplyScalar(3.2),toneMapped:!1}),Ie=new n(new c(3.288,3.3299999999999996,160),Fe);Ie.rotation.x=-Math.PI/2,Ie.position.y=.003,L.add(Ie);let Le=new n(new c(2.98,2.9899999999999998,160),new A({color:new T(0xffffff).multiplyScalar(.22),toneMapped:!1}));Le.rotation.x=-Math.PI/2,Le.position.y=.002,R.add(Le);let Re=new g({color:921620,metalness:.8,roughness:.35}),ze=new n(new ie(3.3299999999999996,3.3299999999999996,.4,96,1,!0),Re);ze.position.y=-.2,L.add(ze);let Be=new n(new w(3.3299999999999996,64),Re);Be.rotation.x=Math.PI/2,Be.position.y=-.4,L.add(Be);let Ve=new n(new s(3.335,.012,6,160),new A({color:Pe.clone().multiplyScalar(2.2),toneMapped:!1}));Ve.rotation.x=Math.PI/2,Ve.position.y=-.38,L.add(Ve),await x(`kurulum-platform`);let B=ce({quality:a?`low`:`high`});R.add(B.group),R.add(B.shadow),await x(`kurulum-araba`);let He=ke(),Ue=new g({color:9212316,map:He,metalness:.45,roughness:.5}),We=new n(new c(3.3499999999999996,46,128,1),Ue);We.rotation.x=-Math.PI/2,P.add(We);let Ge=new n(new c(3.3499999999999996,3.375,160),new A({color:new T(0xffffff).multiplyScalar(.35),toneMapped:!1}));Ge.rotation.x=-Math.PI/2,Ge.position.y=.002,P.add(Ge);let V=new k;P.add(V);let Ke=new n(new ie(3.36,3.36,Te,72,1,!0),new g({color:724240,metalness:.75,roughness:.42,side:1}));Ke.position.y=-17,V.add(Ke);let qe=new s(3.32,.014,6,120,Math.PI*2-1.9);qe.rotateZ(Math.PI/2+.95),qe.rotateX(Math.PI/2);let Je=new A({color:0xffffff,toneMapped:!1}),Ye=new fe(qe,Je,16),H=new i,Xe=new T;for(let e=0;e<16;e++)H.position.set(0,-.9-e*2.05,0),H.updateMatrix(),Ye.setMatrixAt(e,H.matrix),Ye.setColorAt(e,e%3==1?Xe.set(0xff4d2e):Xe.set(0xdfe8ff));V.add(Ye);let Ze=new le(.05,Te,.09),Qe=new g({color:1711395,metalness:.9,roughness:.3});for(let e=0;e<8;e++){let t=e/8*Math.PI*2+.2;if(Math.cos(t)>.6&&Math.abs(Math.sin(t))<.6)continue;let r=new n(Ze,Qe);r.position.set(Math.sin(t)*3.3,-17,Math.cos(t)*3.3),r.rotation.y=t,V.add(r)}let $e=new k;$e.position.y=-10.549999999999999,V.add($e);let et=new n(new ie(1.6,1.7,.16,64),new g({color:1053207,metalness:.8,roughness:.3}));$e.add(et);let tt=new n(new s(1.65,.012,6,120),new A({color:Pe.clone().multiplyScalar(3),toneMapped:!1}));tt.rotation.x=Math.PI/2,tt.position.y=.085,$e.add(tt),await x(`kurulum-zemin-kuyu`);let U=new k;U.position.y=Ce,P.add(U);let nt=ae();await x(`kurulum-motor-doku`);let W=ue(nt);U.add(W.group);let rt=new te(0xffd2b0,14,9,1.6);rt.position.set(1.8,2.2,2.6),U.add(rt);let it=new te(7328767,5,6,1.8);it.position.set(-1.3,1.4,-.9),U.add(it),await x(`kurulum-motor`);let G=new n(new e(64,28),Me());G.rotation.x=-Math.PI/2,G.position.y=.008,G.renderOrder=2,P.add(G);let at=a?34:70,ot=new e(1,.007),st=new A({color:0xffffff,transparent:!0,opacity:0,blending:2,depthWrite:!1,toneMapped:!1}),K=new fe(ot,st,at),ct=[];for(let e=0;e<at;e++){let t=-1.4-Math.random()*6;ct.push({x:(Math.random()*2-1)*16,y:.15+Math.random()*2.6,z:t,len:1+Math.random()*3.5,sp:.7+Math.random()*.8}),K.setColorAt(e,Math.random()<.25?Xe.setRGB(1.3,.38,.22):Xe.setRGB(.75,.85,1))}K.frustumCulled=!1,K.renderOrder=3,P.add(K);let lt=new ie(.35,2.3,10,40,1,!0),ut=[];for(let[e,t,r,i]of[[-3.4,-2.6,.08,.9],[.4,-4.2,-.04,1],[3.8,-1.6,-.1,.75]]){let a=new n(lt,je(0xdfe6ff,.09*i));a.position.set(e,5,t),a.rotation.z=r,a.renderOrder=4,P.add(a),ut.push(a)}let dt=a?160:380,ft=new Float32Array(dt*3);for(let e=0;e<dt;e++)ft[e*3]=(Math.random()*2-1)*8,ft[e*3+1]=Math.random()*6,ft[e*3+2]=(Math.random()*2-1)*6-1;let pt=new re;pt.setAttribute(`position`,new C(ft,3));let mt=new d(pt,new f({color:0x9aa6b8,size:.018,transparent:!0,opacity:.55,depthWrite:!1,blending:2}));P.add(mt);let ht=new O(4,4,{type:j,samples:N.samples}),q=new _e(D,ht);q.setPixelRatio(N.dpr),q.addPass(new ve(P,F));let gt=new be(new y(256,256),a?.45:.55,.32,1.5);q.addPass(gt),q.addPass(new xe);let J=1,Y=1;function _t(){J=window.innerWidth,Y=window.innerHeight,D.setSize(J,Y,!1),q.setSize(J,Y);let e=N.bloomRes;gt.setSize(Math.max(64,Math.round(J*N.dpr*e)),Math.max(64,Math.round(Y*N.dpr*e))),F.aspect=J/Y,F.updateProjectionMatrix(),z&&z.getRenderTarget().setSize(Math.round(J*N.dpr*N.refl),Math.round(Y*N.dpr*N.refl))}_t(),_(`kurulum-son`,performance.now()-v,1);function vt(e){e=Math.max(0,Math.min(de.length-1,e|0));let t=M(e),n=t.samples!==N.samples;if(Object.assign(N,t),me=e,D.setPixelRatio(N.dpr),q.setPixelRatio(N.dpr),n)for(let e of[q.renderTarget1,q.renderTarget2])e.samples=N.samples,e.dispose();return gt.enabled=N.bloom,_t(),e}function yt(){let e=JSON.stringify(M(me));for(let t=me+1;t<de.length;t++)if(JSON.stringify(M(t))!==e)return vt(t);return-1}let bt=new o,X={x:0,y:0,tx:0,ty:0},xt=0,St=0,Ct=()=>J/Y<1;function wt(e,t){St+=t;let n=J/Y,r=n>=1.25?1:1+.95*Math.min(1,(1.25-n)/.8);X.x+=(X.tx-X.x)*Math.min(1,t*3),X.y+=(X.ty-X.y)*Math.min(1,t*3);let i=(e.az+X.x*2.6)*De,a=(e.el+X.y*1.3)*De,o=e.r*r;bt.set(e.tx,e.ty,e.tz),F.position.set(bt.x+Math.sin(i)*Math.cos(a)*o,bt.y+Math.sin(a)*o,bt.z+Math.cos(i)*Math.cos(a)*o),F.lookAt(bt);let s=Ct()?e.fov+6:e.fov;F.fov!==s&&(F.fov=s);let c=Ct()?e.msx:e.sx,u=Ct()?e.msy:e.sy;F.setViewOffset(J,Y,-c*J,u*Y,J,Y),I.position.set(0,e.ty-.55,0),L.position.y=e.platY,R.rotation.y=e.yaw*De,B.group.position.y=e.lift,B.group.rotation.z=e.pitch*De,B.shadow.material.opacity=1-Math.min(1,e.lift/1.4),B.setLights(e.lights),B.setBeams(e.beams),B.setWheelSpin(e.spin);let d=e.platY>-15;B.group.visible=d,z&&(z.visible=e.platY>-9&&F.position.y>e.platY+.05),Fe.color.copy(Pe).multiplyScalar(2.2+1.2*e.lights);let f=Math.max(e.es,1e-4);if(U.visible=e.es>.003,U.position.y=e.ey,U.scale.setScalar(f),U.rotation.y=(e.engYaw+(l?0:Math.sin(St*.25)*4))*De,U.visible&&(W.setExplode(e.explode),W.setRPM(e.rpm+(l?0:Math.sin(St*9)*40*(e.rpm/7e3)))),Je.color.setScalar(.4+2.6*e.shaft),V.visible=F.position.y<3.5||e.platY<-.05,xt+=t*e.speed*2.2,G.material.uniforms.uOff.value=xt,G.material.uniforms.uI.value=e.speed,G.visible=e.speed>.01&&F.position.y>-.5,st.opacity=e.streak*.45,K.visible=e.streak>.01,K.visible){for(let n=0;n<at;n++){let r=ct[n];r.x-=t*e.streak*18*r.sp,r.x<-18&&(r.x+=36),H.position.set(r.x,r.y,r.z),H.scale.set(r.len*(.4+e.streak),1,1),H.updateMatrix(),K.setMatrixAt(n,H.matrix)}K.instanceMatrix.needsUpdate=!0}for(let t of ut)t.material.uniforms.uI.value=e.cones;for(let t of ut)t.visible=e.cones>.01&&F.position.y>-3;mt.visible=F.position.y>-3,l||(mt.rotation.y=St*.01)}function Tt(e){B.update(e),W.update(e)}let Z=D.getContext(),Et=Z.getExtension(`EXT_disjoint_timer_query_webgl2`),Q=[],Dt=[];function Ot(){for(;Q.length&&Z.getQueryParameter(Q[0],Z.QUERY_RESULT_AVAILABLE);){let e=Q.shift();Z.getParameter(Et.GPU_DISJOINT_EXT)||Dt.push(Z.getQueryParameter(e,Z.QUERY_RESULT)/1e6),Z.deleteQuery(e)}}function kt(){let e=Et&&Q.length<8?Z.createQuery():null;e&&Z.beginQuery(Et.TIME_ELAPSED_EXT,e),q.render(),e&&(Z.endQuery(Et.TIME_ELAPSED_EXT),Q.push(e)),Q.length&&Ot()}function At(){if(!Et)return null;let e=Dt;return Dt=[],e}async function $(e,t,n=30){let r=performance.now(),i=0;for(let a of t){a(),i++;let t=performance.now()-r;t>n&&(_(e,t,i),await h(),r=performance.now(),i=0)}i&&_(e,performance.now()-r,i),await h()}async function jt(e,t){let n=performance.now(),r=D.info.programs,i=0;for(;i<r.length&&performance.now()<t;)r[i].isReady()?i++:await new Promise(e=>setTimeout(e,20));m.adimlar[e]={beklemeMs:Math.round(performance.now()-n),hazir:i,program:r.length}}async function Mt({sureMs:e=1e4}={}){let t=performance.now(),i=t+e,a=[];P.traverse(e=>a.push([e,e.visible,e.frustumCulled]));let o=()=>{for(let[e,t,n]of a)e.visible=t,e.frustumCulled=n},s=D.getRenderTarget(),c=e=>e.isMesh||e.isPoints||e.isLine||e.isSprite,l=e=>{let t=0;return e.traverse(e=>{c(e)&&t++}),t},u=e=>{let t=!1;return e.traverse(e=>{e.isLight&&(t=!0)}),t},d=e=>{for(let t=e;t;t=t.parent)if(t===U)return!0;return!1},f=[],p=e=>{if(!e.isLight){if(!u(e)&&(l(e)<=12||!e.children.length||c(e)))l(e)&&f.push(e);else for(let t of e.children)p(t)}};for(let e of P.children)p(e);let h=new Set,g=e=>{e&&e.isTexture&&!e.isRenderTargetTexture&&e.image&&h.add(e)};P.traverse(e=>{for(let t of Array.isArray(e.material)?e.material:e.material?[e.material]:[]){for(let e in t)g(t[e]);if(t.uniforms)for(let e in t.uniforms)g(t.uniforms[e].value)}}),await $(`doku`,[...h].map(e=>()=>D.initTexture(e)));let _=e=>()=>{D.setRenderTarget(q.readBuffer),D.compile(e,F,P),D.setRenderTarget(s)};try{for(let[e]of a)e.visible=!0;await $(`derle-A`,f.map(_)),U.visible=!1,await $(`derle-B`,f.filter(e=>!d(e)).map(_))}finally{o()}await jt(`bekle-sahne`,i);let v=new O(64,64,{type:j}),y=e=>()=>{for(let t of f)t.visible=t===e;D.setRenderTarget(v),D.render(P,F),D.setRenderTarget(s)};try{for(let[e]of a)e.visible=!0,e.frustumCulled=!1;F.position.set(0,4,10),F.lookAt(0,0,0),await $(`isinma-A`,f.map(y)),U.visible=!1,await $(`isinma-B`,f.filter(e=>!d(e)).map(y))}finally{o(),v.dispose()}let b=[];for(let e in gt){let t=gt[e];for(let e of Array.isArray(t)?t:[t])e?.isShaderMaterial&&b.push(e)}let x=new re;x.setAttribute(`position`,new E([-1,3,0,-1,-1,0,3,-1,0],3)),x.setAttribute(`uv`,new E([0,2,0,0,2,0],2));let S=new n(x),C=new r(-1,1,1,-1,0,1);await $(`derle-bloom`,b.map(e=>()=>{S.material=e,D.setRenderTarget(q.readBuffer),D.compile(S,C),D.setRenderTarget(s)})),x.dispose(),await jt(`bekle-bloom`,i),await $(`son-islem`,[()=>q.render()]),m.toplamMs=Math.round(performance.now()-t),m.birim=f.length}function Nt(e,t){X.tx=e,X.ty=t}let Pt=new o;function Ft(e,t){return e.getWorldPosition(Pt),Pt.project(F),t.x=(Pt.x*.5+.5)*J,t.y=(-Pt.y*.5+.5)*Y,t.z=Pt.z,t}function It(){for(let e of Q)Z.deleteQuery(e);Q.length=0,B.dispose(),W.dispose(),q.dispose?.(),ht.dispose(),z&&z.dispose(),P.traverse(e=>{(e.isMesh||e.isPoints||e.isInstancedMesh)&&(e.geometry?.dispose(),(Array.isArray(e.material)?e.material:[e.material]).forEach(e=>e?.dispose()))}),He.dispose(),P.environment?.dispose(),D.dispose()}return{renderer:D,scene:P,camera:F,car:B,engine:W,engineRoot:U,apply:wt,update:Tt,render:kt,resize:_t,compile:Mt,setMouse:Nt,project:Ft,dispose:It,setQuality:vt,lowerQuality:yt,takeGpuTimes:At,isinma:m,get size(){return{W:J,H:Y}},get quality(){return{kademe:me,pikselOrani:N.dpr,yansima:z?N.refl:0,bloom:N.bloom?N.bloomRes:0,msaa:N.samples}}}}export{Ce as ENGINE_Y,R as createStage};
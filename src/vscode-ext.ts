import * as app from "./my-mind.js";
import Format, { repo as formatRepo, getByName } from "./format/format.js";
import * as pubsub from "./pubsub.js";
import MindMap, { Jsonified, setMapCss } from "./map.js";
import { repo as commandRepo, Key } from "./command/command.js";
import { repo as backendRepo } from "./backend/backend.js"
import ImageBackend, {Format as ImgFormat} from "./backend/image.js";

export default class VscodeExt {
    // @ts-ignore
	vscode_api = typeof(acquireVsCodeApi) != 'undefined' ? acquireVsCodeApi() : undefined;
	_initialized = false;
	// Returns a function, that, as long as it continues to be invoked, will not
	// be triggered. The function will be called after it stops being called for
	// N milliseconds. If `immediate` is passed, trigger the function on the
	// leading edge, instead of the trailing.
	debounce(func: any, wait:number, immediate:boolean) {
		let timeout: any;
		return () => {
			let context = this;
            let args = arguments;
			let later = function() {
				timeout = null;
				if (!immediate) func.apply(context, args);
			};
			var callNow = immediate && !timeout;
			clearTimeout(timeout);
			timeout = setTimeout(later, wait);
			if (callNow) func.apply(context, args);
		};
	}
/*	handleEvent: function(event) {
		console.log("event handle from VSCPlugin");
		switch (event.type) {
			case "message":
				const message = event.data; // The json data that the extension sent
				switch (message.type) {
					case 'update':
						const text = message.text;
		
						// Update our webview's content
						this.updateContent(text);
		
						// Then persist state information.
						// This state is returned in the call to `vscode.getState` below when a webview is reloaded.
						//vscode.setState({ text });
		
						return;
				}	
				break;
		}
	},*/
	vscodeMessage(event: any) {
		const message = event.data; // The json data that the extension sent
		switch (message.type) {
			case 'update':
				const text = message.text;

				// Update our webview's content
				this._initialized = false;  //阻止发送changed事件
				this.updateContent(text);
				this._initialized = true;

				return;
			case 'updateMapCss':
				setMapCss(message.text);
				return;
			case 'saveAsPng':
				this.doSaveAsImage("png");
				return;
			case 'saveAsSvg':
				this.doSaveAsImage("svg");
					return;
		}	
	}
	/**
	 * Render the document in the webview.
	 */
	updateContent( text:string) {
		let json;
		try {
			if (!text) {
				//MM.App.setMap(new MM.Map({root: "vscode mindmap"}));
                app.showMap(new MindMap());
			}
			else{
                let format = formatRepo.get("native");
				let json:Jsonified = format!.from(text);//JSON.parse(text);
                app.showMap(MindMap.fromJSON(json));
			}
		} catch {
			return;
		}
	}
	updateTextDocument(){
		let format = formatRepo.get("native");
		var json = app.currentMap.toJSON();
		var dataContent = format?.to(json);
		this.vscode_api.postMessage({type:"changed",data:dataContent});
	}
	_timeout:any = null;
	delayUpdateTextDocument() {
		clearTimeout(this._timeout);
		this._timeout = setTimeout(this.updateTextDocument.bind(this), 500);
	}
	handleMessage(message: string, publisher?: any, data?: any) {
		switch (message) {
			case "item-change":
				if(this._initialized)
					this.delayUpdateTextDocument();
			break;
		}
	}
	async doSaveAsImage(format:string){
		let imgBackend:ImageBackend = <ImageBackend>backendRepo.get("image");
		let url = await imgBackend.save(format as ImgFormat);
		imgBackend.download(url);
	}
	init(){
		// Handle messages sent from the extension to the webview
		//window.addEventListener('message', this); //这个也可以工作，配合handleEvent方法
		window.addEventListener('message', this.vscodeMessage.bind(this));  //这样子需要绑定this对象

		pubsub.subscribe("item-change", this);
		this.vscode_api.postMessage({type:"ready"});

        document!.querySelector("#ui")!.querySelector("p")!.style.display="none";
		//阻止my-mind自己的新建、打开和保存操作
        commandRepo.get("save")!.execute = function(){};
        commandRepo.get("save-as")!.execute = function(){};
        commandRepo.get("load")!.execute = function(){};
        commandRepo.get("new")!.execute = function(){};
	}
}

export let vscExt: VscodeExt =new VscodeExt();
vscExt.init();


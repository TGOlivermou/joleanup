const collator=new Intl.Collator('pt-BR',{numeric:true,sensitivity:'base'});
const sizeOrder=['PP','P','M','G','GG','XG','XGG','XXG','XXXG'];
function dimensions(label:string){return label.split(' · ').map(part=>{const position=part.indexOf(':');return {name:part.slice(0,position).trim(),value:part.slice(position+1).trim()}}).sort((a,b)=>{
 const priority=(name:string)=>/^(cor|color|colour)$/i.test(name)?0:/^(tamanho|size|talla)$/i.test(name)?1:2;
 return priority(a.name)-priority(b.name)||collator.compare(a.name,b.name);
})}
export function compareModelLabels(a:{label:string;modelId:number},b:{label:string;modelId:number}){
 const left=dimensions(a.label),right=dimensions(b.label);
 for(let i=0;i<Math.max(left.length,right.length);i++){
  if(!left[i])return -1;if(!right[i])return 1;
  const x=left[i],y=right[i];let difference=collator.compare(x.name,y.name);
  if(!difference&&/^(tamanho|size|talla)$/i.test(x.name)){const px=sizeOrder.indexOf(x.value.toUpperCase()),py=sizeOrder.indexOf(y.value.toUpperCase());if(px>=0||py>=0)difference=(px>=0?px:100)-(py>=0?py:100)}
  difference=difference||collator.compare(x.value,y.value);if(difference)return difference;
 }
 return a.modelId-b.modelId;
}
export function validateDraft(value:unknown,isModel:boolean,hasModels:boolean){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('invalid_draft');
 const data=value as Record<string,unknown>;
 const validText=(v:unknown,max:number)=>typeof v==='string'&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v);
 if(!validText(data.sku,256))throw Error('invalid_sku');
 if(!isModel&&(!validText(data.name,256)||!(data.name as string).trim()))throw Error('invalid_name');
 const price=data.price===null?null:typeof data.price==='number'&&Number.isFinite(data.price)&&data.price>=0&&data.price<=1e9&&Math.abs(data.price*100-Math.round(data.price*100))<1e-5?data.price:undefined;
 const stock=data.stock===null?null:typeof data.stock==='number'&&Number.isSafeInteger(data.stock)&&data.stock>=0&&data.stock<=1e9?data.stock:undefined;
 if(price===undefined||stock===undefined)throw Error('invalid_price_or_stock');
 if(!isModel&&hasModels&&(price!==null||stock!==null))throw Error('edit_models_individually');
 return {name:isModel?null:(data.name as string).trim(),sku:(data.sku as string).trim(),price,stock};
}

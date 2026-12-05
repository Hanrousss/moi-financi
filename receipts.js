// Receipt parsing produces a draft only. Applying stock requires explicit approval.
const RECEIPT_LIMIT=200;
const receiptNormalize=s=>String(s||'').toLocaleLowerCase('ru').replaceAll('ё','е').replace(/\s+/g,' ').trim();
const RECEIPT_ALIASES=[
 ['Молоко 2.5%',/\bmilk\b|молоко/i,/овсян|миндал|кокос|растительн|соев/i],
 ['Яйца',/яйц|\beggs?\b/i],['Шампиньоны',/шампин|champignon|mushroom/i,/маринован|консерв/i],
 ['Сыр полутвёрдый',/сыр.*(?:российск|голландск|гауда|тильзит|полутверд)|\bcheese\b/i,/плавлен|творожн|сырок|соус/i],
 ['Ветчина',/ветчин|\bham\b/i,/пицц|сэндвич|салат/i],['Картофель',/картоф|\bpotato/i,/чипс|пюре|фри/i],
 ['Куриное филе',/(?:курин|куриц).*филе|филе.*(?:курин|куриц)|chicken breast/i,/фарш|котлет/i],
 ['Фарш птицы, около 8% жира',/фарш.*(?:птиц|курин|индей)|(?:птиц|курин|индей).*фарш/i],
 ['Творог рассыпчатый 5%',/творог/i,/сырок|масса|десерт/i],['Йогурт натуральный 2%',/йогурт.*(?:натурал|без сахар)|натурал.*йогурт/i,/питьев|клубнич|десерт/i],
 ['Огурцы',/огурц/i,/маринован|солен/i],['Помидоры',/помидор|томаты свеж/i],['Капуста белокочанная',/капуст.*белокочан|белокочан.*капуст/i],
 ['Морковь',/морков/i,/по-корейск/i],['Лук репчатый',/лук.*репчат|репчат.*лук/i],['Рис',/(?:^|\s)рис(?:\s|$|,)/i,/каша|готов|смесь/i],
 ['Макароны',/макарон|спагетти|пенне|фузилли/i],['Мука',/мука.*пшенич|пшенич.*мука/i],['Лаваш тонкий',/лаваш/i,/рулет|начинк/i],
 ['Хлеб для тостов',/хлеб.*тост|тост.*хлеб/i],['Брокколи замороженная',/брокколи/i,/суп|смесь|соус/i],['Нут консервированный без жидкости',/нут.*консерв|консерв.*нут/i],
 ['Яблоки',/яблок/i,/сок|пюре|повидл|компот|пирог/i],['Банан без кожуры',/банан/i,/йогурт|сок|молок/i],['Груша',/груш/i,/сок|пюре|компот/i]
];
export function receiptMatchProduct(name,products){
 const text=receiptNormalize(name);
 const exact=products.filter(p=>text===receiptNormalize(p.name)||text.startsWith(receiptNormalize(p.name)+' '));
 if(exact.length===1&&!RECEIPT_ALIASES.some(([canonical,,reject])=>canonical===exact[0].name&&reject?.test(text)))return exact[0];
 const aliases=RECEIPT_ALIASES.filter(([,pattern,reject])=>pattern.test(text)&&!reject?.test(text));
 const candidates=products.filter(p=>aliases.some(([canonical])=>receiptNormalize(p.name)===receiptNormalize(canonical)));
 return candidates.length===1?candidates[0]:null;
}
function receiptAmount(text,product){
 if(/-\s*\d+(?:[.,]\d+)?\s*(?:кг|гр|г|мл|л|шт|kg|ml|g|l|pcs?)(?=\s|$|[^а-яa-z])|[xх×*]\s*-\d/i.test(text))return {quantity:null,unit:product?.unit||'g',warning:'Отрицательное количество: проверь возврат. Автоматического пополнения не будет.'};
 const cleaned=text.replaceAll(',', '.'),mass=cleaned.match(/(\d+(?:\.\d+)?)\s*(кг|kg|г\.?|гр\.?|g|мл|ml|л|l)(?=\s|$|[^а-яa-z])/i);
 const countMatch=cleaned.match(/(?:кг|гр|г|мл|л|шт\.?|pcs?|kg|ml|g|l)\s*[xх×*]\s*(\d{1,3})(?![.\d])/i)||cleaned.match(/(?:кол(?:ичество|[.-]во)?\s*[:=]?\s*)(\d{1,3})(?![.\d])/i);
 const pieces=cleaned.match(/(\d{1,3})\s*(?:шт\.?|pcs?)(?=\s|$|[^a-zа-я])/i);
 const count=countMatch?Number(countMatch[1]):mass&&pieces?Number(pieces[1]):1;
 if(count<1||count>100)return {quantity:null,unit:product?.unit||'g',warning:'Проверь число упаковок'};
 if(mass&&product?.name==='Банан без кожуры')return {quantity:null,unit:'g',warning:'В чеке обычно вес с кожурой. Укажи вес мякоти вручную.'};
 if(mass&&product?.name==='Нут консервированный без жидкости'&&!/без жидкост|слит|drained/i.test(text))return {quantity:null,unit:'g',warning:'Нужен вес нута без жидкости, а не вес банки. Проверь упаковку и укажи вручную.'};
 if(mass){const unit=mass[2].toLowerCase().replace('.',''),volume=['мл','ml','л','l'].includes(unit),basis=['кг','kg','л','l'].includes(unit)?1000:1,quantity=Math.round(Number(mass[1])*basis*count*100)/100;
  if(product&&product.unit!==(volume?'ml':'g'))return {quantity:null,unit:product.unit,warning:'В чеке другая единица: укажи количество в единицах продукта'};
  return {quantity:quantity>0&&quantity<=1e7?quantity:null,unit:volume?'ml':'g',warning:count>1?`Учтено упаковок: ${count}. Проверь общий вес / объём.`:''};
 }
 if(pieces&&product?.name==='Яйца')return {quantity:Number(pieces[1])*count*50,unit:'g',warning:'Оценка: одно яйцо ≈ 50 г без скорлупы. Проверь количество.'};
 return {quantity:null,unit:product?.unit||'g',warning:'Вес или объём не распознан. Укажи вручную; цена не используется как вес.'};
}
function receiptDraftRow(rawName,products,index){
 const product=receiptMatchProduct(rawName,products),amount=receiptAmount(rawName,product);
 return {id:'row-'+index,rawName:rawName.slice(0,600),name:rawName.replace(/\s+\d.*$/,'').slice(0,200),productId:product?.id||'',...amount,selected:!!product&&amount.quantity>0};
}
export function receiptParse(input,products){
 if(typeof input!=='string'||input.length>200000)throw new Error('Слишком много текста. Загрузи один чек или часть списка.');
 const trimmed=input.trim();if(!trimmed)return [];
 if(/(?:^|\n)\s*(?:(?:кассовый\s+)?чек\s+возврата|возврат\s+прихода)/i.test(trimmed))throw new Error('Это чек возврата. Исправь остатки вручную; он не должен пополнять запасы.');
 if(/^[\[{]/.test(trimmed)){
  let parsed;try{parsed=JSON.parse(trimmed);}catch{throw new Error('Не удалось прочитать JSON чека');}
  const items=Array.isArray(parsed)?parsed:parsed.items||parsed.products||parsed.positions;
  if(!Array.isArray(items)||items.length>RECEIPT_LIMIT)throw new Error('В JSON нужен список items с name, quantity и unit.');
  return items.filter(i=>i&&typeof (i.name||i.title)==='string').map((i,n)=>{
   const title=i.name||i.title,unit=String(i.unit||''),q=Number(i.quantity),count=Number(i.count||1),pack=Number(i.packSize);
   const text=title+(Number.isFinite(pack)&&pack>0?' '+pack+' '+unit:Number.isFinite(q)&&q>0&&unit?' '+q+' '+unit:'')+(count>1?' x '+count:'');
   const row=receiptDraftRow(text,products,n);row.rawName=title;
   if(!(Number.isFinite(q)&&q>0&&unit)&&!(pack>0&&unit)){row.quantity=null;row.selected=false;row.warning='Укажи вес или объём вручную';}return row;
  });
 }
 const rawLines=trimmed.split(/\r?\n/);const separator=rawLines[0].includes(';')?';':rawLines[0].includes('\t')?'\t':',';
 const csvCells=line=>{const out=[];let value='',quoted=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}else if(c===separator&&!quoted){out.push(value.trim());value='';}else value+=c;}out.push(value.trim());return out;};
 const headers=csvCells(rawLines[0]).map(receiptNormalize),nameIndex=headers.findIndex(x=>['name','title','наименование','товар','продукт'].includes(x)),quantityIndex=headers.findIndex(x=>['quantity','количество','вес'].includes(x)),unitIndex=headers.findIndex(x=>['unit','единица','ед'].includes(x));
 if(nameIndex>=0&&quantityIndex>=0&&unitIndex>=0){return receiptParse(JSON.stringify({items:rawLines.slice(1).filter(x=>x.trim()).map(line=>{const cells=csvCells(line);return {name:cells[nameIndex],quantity:Number(String(cells[quantityIndex]).replace(',','.')),unit:cells[unitIndex]};})}),products);}
 const lines=trimmed.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<\/(?:p|div|li|tr|h\d)>|<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').split(/\r?\n/).map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean);
 const skip=/^(?:итого|всего|к оплате|кассир|скидка|бонус|адрес|телефон|инн|унп|чек|доставка|оплата|номер заказа|заказ\s*№|магазин|штрихкод|банковск|наличн|безналич|сдача|подытог|итог|total|subtotal|payment|www\.|https?:|[\d\s:./-]+$)/i;
 const rows=[];
 for(let i=0;i<lines.length;i++){
  let line=lines[i];if(/^\d+(?:[.,]\d+)?\s*(?:BYN|BR|руб\.?|р\.?|ƃ|₽)\s*$/i.test(line))continue;if(skip.test(line)||!/[а-яa-z]{3}/i.test(line)||line.length<3)continue;
  // Weight/count and fiscal arithmetic often sit on the following one or two lines.
  for(let n=0;n<3&&i+1<lines.length;n++){const next=lines[i+1];if(/^(?:\d+(?:[.,]\d+)?\s*(?:кг|г|гр|мл|л|шт|kg|g|ml|l|pc)|[xх×*]\s*\d|кол(?:ичество|[.-]во)?\s*[:=])/i.test(next)){line+=' '+next;i++;}else break;}
  rows.push(receiptDraftRow(line,products,rows.length));if(rows.length>RECEIPT_LIMIT)throw new Error('В списке больше 200 строк. Загрузи один чек.');
 }
 return rows;
}
function receiptValidDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
export function validateReceiptHistory(history){return Array.isArray(history)&&history.length<=200&&history.every(r=>r&&Array.isArray(r.fingerprints)&&r.fingerprints.length>0&&r.fingerprints.length<=2&&r.fingerprints.every(f=>typeof f==='string'&&/^[a-f0-9]{64}$/.test(f))&&receiptValidDate(r.weekKey)&&new Date(r.weekKey).getUTCDay()===1&&receiptValidDate(r.date)&&Number.isInteger(r.count)&&r.count>0&&r.count<=200);}
export function receiptWasImported(data,fingerprints){return (data.receiptImports||[]).some(r=>r.fingerprints.some(f=>fingerprints.includes(f)));}
export async function receiptFingerprint(value){const bytes=typeof value==='string'?new TextEncoder().encode(receiptNormalize(value)):value;return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');}
export function receiptApply(data,weekKey,draft,{approved=false,allowDuplicate=false,fingerprints=[],date,idFactory}={}){
 if(!approved)throw new Error('Сначала проверь строки и подтверди добавление.');
 if(!Array.isArray(draft)||draft.length>200)throw new Error('Некорректный список покупок');
 if(receiptWasImported(data,fingerprints)&&!allowDuplicate)throw new Error('Этот чек уже добавлялся. Подтверди повторное добавление отдельно.');
 const rows=draft.filter(r=>r.selected);if(!rows.length)throw new Error('Выбери хотя бы один продукт');
 const products=structuredClone(data.products),pantry={...(data.weeks[weekKey]?.pantry||{})};let sequence=0;
 for(const row of rows){
  if(!Number.isFinite(row.quantity)||row.quantity<=0||row.quantity>1e7||!['g','ml'].includes(row.unit))throw new Error('Проверь количество в каждой выбранной строке');
  let product=products.find(p=>p.id===row.productId);
  if(row.productId==='__new__'){
   const name=String(row.name||'').trim();if(!name||name.length>200)throw new Error('Укажи название нового продукта');
   product=products.find(p=>receiptNormalize(p.name)===receiptNormalize(name)&&p.unit===row.unit);
   if(!product){let id;do{id=idFactory?idFactory():'receipt-product-'+Date.now()+'-'+sequence++;}while(products.some(p=>p.id===id));product={id,name,unit:row.unit,nutrition:{kcal:null,protein:null,fat:null,carbs:null},price:null,note:'Добавлен из покупки. КБЖУ нужно заполнить отдельно.'};products.push(product);}
  }
  if(!product||product.unit!==row.unit)throw new Error('Выбери продукт и проверь его единицу измерения');
  pantry[product.id]=Math.round(((pantry[product.id]||0)+row.quantity)*100)/100;if(pantry[product.id]>1e9)throw new Error('Слишком большое количество');
 }
 if(products.length>2000)throw new Error('В книге уже слишком много продуктов');
 const history=[...(data.receiptImports||[]),{fingerprints:[...new Set(fingerprints)],weekKey,date,count:rows.length}].slice(-200);
 if(!validateReceiptHistory(history)||!data.weeks[weekKey])throw new Error('Проверь неделю и данные чека');
 // Commit only after every selected row and the duplicate check have passed.
 data.products=products;data.weeks[weekKey].pantry=pantry;data.receiptImports=history;
 return rows.length;
}

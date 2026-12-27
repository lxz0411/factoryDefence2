// Read Excel's UTF-8 CSV (including a BOM, CRLF, doubled quotes and quoted
// newlines). Malformed rows must not silently shift the columns of a recipe.
export function parseCSV(source,file='CSV'){
  const s=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  const rows=[]
  let cells=[],value='',quoted=false,closed=false,line=1,start=1
  const fail=reason=>{throw Error(file+' 第 '+line+' 行 · '+reason)}
  for(let i=0;i<=s.length;i++){
    const char=s[i]
    if(quoted){
      if(char===undefined)fail('第 '+start+' 行的引号未闭合')
      if(char==='"'){
        if(s[i+1]==='"'){value+='"';i++}
        else{quoted=false;closed=true}
      }else{
        value+=char
        if(char==='\n')line++
      }
    }else if(char===','||char==='\n'||char===undefined){
      cells.push(value)
      value=''
      closed=false
      if(char===',')continue
      if(cells.length!==1||cells[0]!=='')rows.push({line:start,cells})
      cells=[]
      start=++line
    }else if(closed)fail('右引号后只能跟逗号或换行')
    else if(char==='"'){
      if(value)fail('字段内的双引号应写为两个双引号并包住字段')
      quoted=true
    }else value+=char
  }
  if(!rows.length)fail('空表')
  const names=rows.shift().cells.map(v=>v.trim())
  if(names.some(n=>!n)||new Set(names).size!==names.length)throw Error(file+' · 表头缺失或重复')
  return {names,rows}
}

const decimal=/^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i
const keyPattern=/^[A-Za-z][A-Za-z0-9_]*$/
export function table(read,name,header){
  const file=name+'.csv'
  const {names,rows}=parseCSV(read(file),file)
  const columns=header.split(',')
  const missing=columns.filter(key=>!names.includes(key))
  const unknown=names.filter(key=>!columns.includes(key))
  if(missing.length||unknown.length)throw Error(file+' · '+[missing.length&&'缺少列 '+missing,unknown.length&&'未知列 '+unknown].filter(Boolean).join('，'))
  if(!rows.length)throw Error(file+' · 没有数据')
  return rows.map(({line,cells})=>{
    const check=(ok,message)=>{if(!ok)throw Error(file+' 第 '+line+' 行 · '+message)}
    check(names.length===cells.length,'应有 '+names.length+' 列，读到 '+cells.length+' 列')
    const values=Object.fromEntries(names.map((key,i)=>[key,cells[i].trim()]))
    const text=key=>{
      const t=values[key]
      check(!!t,key+' 不能为空')
      // Copy is plain text. SVG and rich highlights belong to the view.
      check(!/[<>&"\u0000\uFFFD]/.test(t),key+' 含标记或无效字符，请使用 UTF-8 纯文本和中文引号')
      return t
    }
    const id=(key='ID')=>{
      const t=text(key)
      check(keyPattern.test(t)&&!(t in Object.prototype),key+' 标识无效 '+t)
      return t
    }
    const num=(key,min=0,max=Infinity)=>{
      const t=text(key),n=Number(t)
      check(decimal.test(t)&&Number.isFinite(n)&&n>=min&&n<=max,key+' 不是范围内的数值 '+t)
      return n
    }
    const int=(key,min=0,max=Infinity)=>{
      const n=num(key,min,max)
      check(Number.isSafeInteger(n),key+' 必须是整数')
      return n
    }
    const positive=key=>num(key,Number.MIN_VALUE)
    const choice=(key,options)=>{
      const value=text(key)
      check(options.includes(value),key+' 无效 '+value+'，应为 '+options.join(' / '))
      return value
    }
    const color=(key='主色')=>{
      const c=text(key)
      check(/^#[a-f0-9]{6}$/i.test(c),key+' 须为六位十六进制颜色')
      return c
    }
    const list=key=>values[key]?text(key).split('|').map(s=>s.trim()):[]
    return {values,check,text,id,num,int,positive,color,choice,list}
  })
}

export function index(rows,key,value){
  const items={}
  for(const r of rows){
    const id=key(r)
    r.check(!Object.hasOwn(items,id),'重复标识 '+id)
    items[id]=value(r,id)
  }
  return items
}
export function requireKeys(name,obj,keys){
  const missing=keys.filter(key=>!Object.hasOwn(obj,key))
  const extra=Object.keys(obj).filter(key=>!keys.includes(key))
  if(missing.length||extra.length)throw Error(name+'.csv · '+[missing.length&&'缺少 '+missing,extra.length&&'未知 '+extra].filter(Boolean).join('，'))
}
export function consecutive(name,rows,key,start=1){
  const sorted=rows.map(r=>[r.int(key,start),r]).sort((a,b)=>a[0]-b[0])
  return sorted.map(([id,r],i)=>{
    r.check(id===i+start,name+' '+key+' 应从 '+start+' 起连续且不重复')
    return r
  })
}

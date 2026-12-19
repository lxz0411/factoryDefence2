import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {chooseAddress,gameHandler} from '../tools/lan.mjs'

const wifi='10.24.2.55'
const devices={
  'Loopback':[{address:'127.0.0.1',family:'IPv4',internal:true}],
  'Ethernet':[{address:'169.254.3.18',family:'IPv4',internal:false}],
  'WLAN':[{address:wifi,family:'IPv4',internal:false}]
}
test('LAN mode binds a specific local private interface and refuses ambiguous choices',()=>{
  assert.equal(chooseAddress(devices),wifi)
  assert.equal(chooseAddress(devices,wifi),wifi)
  for(const ip of ['0.0.0.0','127.0.0.1','192.168.0.1','169.254.3.18','8.8.8.8']){
    assert.throws(()=>chooseAddress(devices,ip))
  }
  assert.throws(()=>chooseAddress({...devices,other:[{address:'192.168.5.11',family:'IPv4',internal:false}]}))
})
test('campus server exposes only its one playable URL, with no upload or directory browsing',()=>{
  const path='/play/67dcbaef/'
  const host=wifi+':8731'
  const buffer=Buffer.from('<html>烬星防线</html>')
  const handler=gameHandler(host,path,buffer)
  const query=(url,method='GET',client=wifi,h=host)=>{
    const reply={writeHead(code,headers){this.code=code;this.headers=headers},end(data){this.data=data}}
    handler({url,method,headers:{host:h,'accept-encoding':'gzip, br'},socket:{remoteAddress:client}},reply)
    return reply
  }
  const ok=query(path)
  assert.equal(ok.code,200)
  assert.deepEqual(gunzipSync(ok.data),buffer)
  assert.equal(ok.headers['Content-Type'],'text/html; charset=utf-8')
  assert.equal(query(path,'HEAD').data,undefined)
  for(const url of ['/','/index.html','/package.json','/src/app.js',path+'../','/.campus/address.txt'])assert.equal(query(url).code,404)
  assert.equal(query(path,'POST').code,405)
  assert.equal(query(path,'GET','1.1.1.1').code,403)
  assert.equal(query(path,'GET',wifi,'example.org').code,403)
})

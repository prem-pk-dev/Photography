import assert from "node:assert/strict";
import test from "node:test";
import {photoDimensions,photoFrame,createSizedPhoto,PhotoSizingError} from "../src/photoSizing.ts";

test("photo dimensions reject fractional, negative and excessive pixels",()=>{
  assert.deepEqual(photoDimensions("1200","900"),{width:1200,height:900});
  for (const [width,height] of [["0","900"],["-1","900"],["1.2","2"],["1e3","200"],["4097","200"],["4096","4096"],["","3"]]) {
    assert.equal(photoDimensions(width,height),null);
  }
});

test("photo crop follows focus, while contain preserves the entire image",()=>{
  assert.deepEqual(photoFrame(400,200,300,300,"crop"),{width:600,height:300,left:-150,top:0});
  assert.deepEqual(photoFrame(400,200,300,300,"crop",100,50),{width:600,height:300,left:-300,top:0});
  assert.deepEqual(photoFrame(200,400,300,300,"crop",50,100),{width:300,height:600,left:0,top:-300});
  assert.deepEqual(photoFrame(400,200,300,300,"contain"),{width:300,height:150,left:0,top:75});
});

test("original files are unchanged and GIF cannot be sent through static resize",async()=>{
  const file=new File(["image"],"motion.gif",{type:"image/gif"});
  assert.equal(await createSizedPhoto(file,"",null),file);
  await assert.rejects(createSizedPhoto(file,"blob:test",{width:"120",height:"100",fit:"crop",x:50,y:50}),PhotoSizingError);
});

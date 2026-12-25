export async function compressCampaignPhoto(file){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024)throw new Error('Pilih JPG, PNG, atau WebP maksimal 2 MB.');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Foto tidak dapat dibaca.'));img.src=url;});
    const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Browser tidak dapat memproses foto.');
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    for(const quality of [0.85,0.7,0.5,0.35]){
      const data=canvas.toDataURL('image/jpeg',quality);
      const base64=data.split(',')[1];
      if(data.startsWith('data:image/jpeg;')&&base64&&Math.ceil(base64.length*3/4)<=1024*1024)return {base64,preview:data};
    }
    throw new Error('Foto masih terlalu besar. Pilih foto dengan resolusi lebih kecil.');
  }finally{URL.revokeObjectURL(url);}
}

export async function encode(file,cover){
    if(!file)return;
    const max=cover?180000:2097152;
    let blob=file;
    if(file.type!=='video/mp4'){
        if(!/^image\/(webp|jpeg|png)$/.test(file.type)||file.size>15000000) throw Error('عکس JPG، PNG یا WebP تا ۱۵ مگابایت انتخاب کن.');
        const bitmap=await createImageBitmap(file);
        const ratio=Math.min(1,(cover?360:1920)/Math.max(bitmap.width,bitmap.height));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
        canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
        canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
        bitmap.close();
        blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.86));
    }
    if(!blob||blob.size>max)throw Error('حجم خروجی بیش از حد مجاز است. فایل کوچک‌تری انتخاب کن.');
    return new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result.split(',')[1]);
        reader.onerror=()=>reject(Error('فایل خوانده نشد.'));
        reader.readAsDataURL(blob);
    });
}

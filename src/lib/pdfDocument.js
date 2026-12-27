// One place that opens a PDF with the locally hosted worker, fonts and codecs.
export async function openPdf(blob){
 const lib=await import('pdfjs-dist');
 lib.GlobalWorkerOptions.workerSrc=new URL('pdfjs-dist/build/pdf.worker.min.mjs',import.meta.url).toString();
 const task=lib.getDocument({data:new Uint8Array(await blob.arrayBuffer()),cMapUrl:'/pdf-support/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdf-support/standard_fonts/',wasmUrl:'/pdf-support/wasm/',isEvalSupported:false});
 return {lib,task};
}

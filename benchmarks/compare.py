"""Synthetic duplicate pairs only. Run from the repository root."""
import json, time
from pathlib import Path
import numpy as np
import onnxruntime as ort
from huggingface_hub import hf_hub_download
from tokenizers import Tokenizer
pairs=json.loads(Path("backend/fixtures/pairs.json").read_text())
for name in ["Xenova/multilingual-e5-small","Xenova/paraphrase-multilingual-MiniLM-L12-v2"]:
    def get(path):
        return hf_hub_download(name,path)
    tok=Tokenizer.from_file(get("tokenizer.json"))
    tok.enable_padding(pad_id=tok.token_to_id("<pad>") or 0)
    model=ort.InferenceSession(get("onnx/model_quantized.onnx"),providers=["CPUExecutionProvider"])
    start=time.perf_counter()
    texts=[("query: " if "e5" in name else "")+text for row in pairs for text in row[:2]]
    batch=tok.encode_batch(texts)
    data={key:np.array([getattr(x,attr) for x in batch],dtype="int64") for key,attr in
         [("input_ids","ids"),("attention_mask","attention_mask"),("token_type_ids","type_ids")]}
    hidden=model.run(None,{i.name:data[i.name] for i in model.get_inputs()})[0]
    v=(hidden*data["attention_mask"][:,:,None]).sum(1)
    v/=np.linalg.norm(v,axis=1,keepdims=True)
    scores=(v[::2]*v[1::2]).sum(1)
    labels=np.array([x[2] for x in pairs])
    ja=np.array([any("\u3040"<=c<="\u9fff" for c in row[0]) for row in pairs])
    print("EMBEDDING",name,"correct",int(((scores>=.85)==labels).sum()),"of",len(pairs),
          "ja",int((((scores>=.85)==labels)&ja).sum()),"of",int(ja.sum()),"seconds",round(time.perf_counter()-start,4),"scores",scores.round(3).tolist(),flush=True)

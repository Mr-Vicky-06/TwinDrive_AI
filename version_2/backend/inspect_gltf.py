import json
import struct

def read_glb_nodes(filepath):
    with open(filepath, 'rb') as f:
        magic = f.read(4)
        if magic != b'glTF':
            print("Not a GLB file")
            return
            
        version, length = struct.unpack('<II', f.read(8))
        
        chunk_length, chunk_type = struct.unpack('<II', f.read(8))
        if chunk_type != 0x4E4F534A: # 'JSON'
            print("First chunk is not JSON")
            return
            
        json_data = f.read(chunk_length).decode('utf-8')
        gltf = json.loads(json_data)
        
        nodes = gltf.get('nodes', [])
        for i, node in enumerate(nodes):
            name = node.get('name', f'Node_{i}')
            print(f"[{i}] {name}")

read_glb_nodes('d:/Digital_Twin_Blog/prototype/frontend/public/models/scenario_one/tesla_p100d.glb')

import os
from PIL import Image, ImageDraw, ImageFont

def create_perception_gif(input_path, output_path):
    print(f"Loading base image from {input_path}...")
    try:
        base_img = Image.open(input_path).convert("RGBA")
    except Exception as e:
        print(f"Failed to load image: {e}")
        return

    width, height = base_img.size
    
    frames = []
    num_frames = 60
    
    # Try to load a reasonable font, fallback to default
    try:
        # Just use a larger default font if possible, or truetype if on windows
        font = ImageFont.truetype("arial.ttf", 16)
        font_large = ImageFont.truetype("arialbd.ttf", 24)
        font_small = ImageFont.truetype("consola.ttf", 14)
    except:
        font = ImageFont.load_default()
        font_large = font
        font_small = font
        
    for i in range(num_frames):
        # Create a copy of the base image for this frame
        frame = base_img.copy()
        draw = ImageDraw.Draw(frame)
        
        # Calculate progress 0 to 1
        progress = i / (num_frames - 1)
        
        # 1. Add "UI" Overlay - Top Bar
        draw.rectangle([(0, 0), (width, 40)], fill=(15, 23, 42, 200)) # Dark blue header
        draw.text((20, 10), "TwinDrive AI Edge Inference", font=font, fill=(255, 255, 255))
        draw.text((width - 150, 10), f"FPS: {30 + (i%3):.1f} | Latency: 12ms", font=font_small, fill=(167, 243, 208))
        
        # 2. Add Telemetry Overlay - Bottom Left
        draw.rectangle([(20, height - 120), (280, height - 20)], fill=(15, 23, 42, 200))
        speed = max(0, 30 - (progress * 28)) # Decelerating from 30km/h to 2km/h
        draw.text((35, height - 105), f"SPEED: {speed:.1f} km/h", font=font_large, fill=(255, 255, 255))
        
        ttc = max(0.5, 4.2 - (progress * 3))
        ttc_color = (252, 165, 165) if ttc < 2.0 else (167, 243, 208)
        draw.text((35, height - 70), f"TTC: {ttc:.2f}s", font=font, fill=ttc_color)
        
        scenario_time = progress * 2.0
        draw.text((35, height - 45), f"TICK: {scenario_time:.2f}s", font=font_small, fill=(148, 163, 184))
        
        # 3. Simulate moving bounding box for a vehicle
        # Let's say a vehicle is moving towards the camera
        v_w, v_h = 200 + (progress * 50), 120 + (progress * 30)
        v_x = (width / 2) - (v_w / 2) + (progress * 40)
        v_y = (height / 2) + 50 + (progress * 20)
        
        # Draw vehicle bounding box
        draw.rectangle([(v_x, v_y), (v_x + v_w, v_y + v_h)], outline=(56, 189, 248), width=3)
        draw.rectangle([(v_x, v_y - 25), (v_x + 150, v_y)], fill=(56, 189, 248))
        conf_v = 0.92 + (i%5)*0.01
        draw.text((v_x + 5, v_y - 20), f"vehicle [id:4] {conf_v:.2f}", font=font_small, fill=(0, 0, 0))
        
        # Draw trajectory line for vehicle
        traj_end_y = v_y + v_h + 100
        draw.line([(v_x + v_w/2, v_y + v_h), (v_x + v_w/2, traj_end_y)], fill=(56, 189, 248), width=2)
        
        # 4. Simulate moving bounding box for a pedestrian crossing
        p_start_x = width - 250
        p_end_x = width / 2 - 50
        p_x = p_start_x - (progress * (p_start_x - p_end_x))
        p_y = height / 2 + 30
        p_w, p_h = 40, 110
        
        # Draw pedestrian bounding box
        draw.rectangle([(p_x, p_y), (p_x + p_w, p_y + p_h)], outline=(251, 191, 36), width=3)
        draw.rectangle([(p_x, p_y - 25), (p_x + 130, p_y)], fill=(251, 191, 36))
        conf_p = 0.88 + (i%4)*0.01
        draw.text((p_x + 5, p_y - 20), f"person [id:7] {conf_p:.2f}", font=font_small, fill=(0, 0, 0))
        
        # 5. Validation Event Overlay (appears when TTC < 2.0)
        if ttc < 2.0:
            draw.rectangle([(width - 250, height - 80), (width - 20, height - 20)], fill=(220, 38, 38, 220))
            draw.text((width - 235, height - 65), "EVENT: YIELD_TRIGGERED", font=font, fill=(255, 255, 255))
            draw.text((width - 235, height - 45), f"Decel Required: {4.0 + (progress*2):.1f} m/s²", font=font_small, fill=(254, 226, 226))
            
            # Highlight pedestrian in red
            draw.rectangle([(p_x - 5, p_y - 5), (p_x + p_w + 5, p_y + p_h + 5)], outline=(220, 38, 38), width=2)
        else:
            draw.rectangle([(width - 250, height - 60), (width - 20, height - 20)], fill=(22, 163, 74, 200))
            draw.text((width - 235, height - 45), "STATUS: NORMAL", font=font, fill=(255, 255, 255))
        
        frames.append(frame.convert("RGB"))
        
    print(f"Saving {num_frames} frames to {output_path}...")
    frames[0].save(
        output_path,
        save_all=True,
        append_images=frames[1:],
        duration=50, # 20fps
        loop=0,
        optimize=True
    )
    print("Done!")

if __name__ == "__main__":
    input_img = r"d:\Digital_Twin_Blog\images\simulation-scene.png"
    output_gif = r"d:\Digital_Twin_Blog\images\perception-demo.gif"
    create_perception_gif(input_img, output_gif)

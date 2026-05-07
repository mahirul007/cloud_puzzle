from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
import io, random, base64

app = FastAPI()

# Allow frontend calls
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # allow all origins for dev
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/generate_puzzle/")
async def generate_puzzle(file: UploadFile = File(...), pieces: int = 16):
    # Read uploaded image
    image_bytes = await file.read()
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")

    # Calculate grid size from pieces (e.g. 9 → 3x3, 16 → 4x4, etc.)
    grid_size = int(pieces ** 0.5)

    # ✅ Resize image so each piece is 100px
    target_size = grid_size * 100
    img = img.resize((target_size, target_size))

    piece_w, piece_h = target_size // grid_size, target_size // grid_size

    puzzle_data = []
    for y in range(grid_size):
        for x in range(grid_size):
            box = (x * piece_w, y * piece_h, (x + 1) * piece_w, (y + 1) * piece_h)
            piece = img.crop(box)

            buf = io.BytesIO()
            piece.save(buf, format="PNG")
            piece_b64 = base64.b64encode(buf.getvalue()).decode("utf-8")

            puzzle_data.append({
                "id": f"{y}-{x}",
                "image": piece_b64
            })

    # Shuffle pieces so they appear jumbled
    random.shuffle(puzzle_data)

    return {
        "grid_size": grid_size,
        "board_size": target_size,  # send board size to frontend
        "pieces": puzzle_data
    }

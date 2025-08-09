import express from "express";
import multer from "multer";
import { exec } from "child_process";
import fs from "fs";
import path from "path";

const app = express();
const upload = multer({ dest: "uploads/" });

app.post("/generate", upload.fields([
{ name: "images" }, // multiple images
{ name: "audio", maxCount: 1 }, // voice file
{ name: "subtitles", maxCount: 1 } // SRT file
]), async (req, res) => {
try {
const images = req.files["images"].map((f) => path.resolve(f.path));
const audio = path.resolve(req.files["audio"][0].path);
const subtitles = path.resolve(req.files["subtitles"][0].path);
const output = path.resolve(`output_${Date.now()}.mp4`);

// Create file list for ffmpeg
const listFile = `list_${Date.now()}.txt`;
fs.writeFileSync(listFile, images.map(img => `file '${img}'\nduration 4`).join("\n"));
fs.appendFileSync(listFile, `\nfile '${images[images.length - 1]}'`); // last image freeze

// FFmpeg command with light glitch effect
const cmd = `
ffmpeg -f concat -safe 0 -i ${listFile} -i ${audio} -vf "
scale=1920:1080,
format=yuv420p,
negate=0:enable='between(t,0,0.05)',
drawtext=text=' ':fontcolor=white:fontsize=24,
subtitles=${subtitles}:force_style='Fontsize=28,Alignment=2'
" -r 30 -shortest -y ${output}
`;

exec(cmd, (err) => {
if (err) {
console.error(err);
return res.status(500).send("FFmpeg failed");
}
res.sendFile(output, () => {
fs.unlinkSync(output);
fs.unlinkSync(listFile);
images.forEach(f => fs.unlinkSync(f));
fs.unlinkSync(audio);
fs.unlinkSync(subtitles);
});
});

} catch (error) {
console.error(error);
res.status(500).send("Server error");
}
});

app.get("/", (req, res) => {
res.send("FFmpeg Glitch Video Webhook is running ✅");
});

app.listen(process.env.PORT || 3000, () => {
console.log("Server started on port", process.env.PORT || 3000);
});
// 動作確認用：アプリの判定（RamenPhotos.swift の ramen）を、Macの上で本物の写真にかけて点を出す。
// 仮のiPhoneの画像判定は、どの写真にも同じ答えを返して使えないため（2026-12-29に確認。猫もラーメンも「夜空」になる）
import Foundation
import ImageIO
import Vision
let dir = CommandLine.arguments[1]
for f in try FileManager.default.contentsOfDirectory(atPath: dir).sorted() where f.hasSuffix(".jpg") {
    guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: dir + "/" + f) as CFURL, nil),
          let im = CGImageSourceCreateThumbnailAtIndex(s, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceThumbnailMaxPixelSize: 480, kCGImageSourceCreateThumbnailWithTransform: true] as CFDictionary) else { print(f, "読めない"); continue }
    let r = VNClassifyImageRequest()
    r.usesCPUOnly = true
    try VNImageRequestHandler(cgImage: im, options: [:]).perform([r])
    print(f, ramen(r.results ?? []))
}

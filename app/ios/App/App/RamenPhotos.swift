import Capacitor
import CoreLocation
import ImageIO
import Photos
import PhotosUI
import UIKit
import Vision

/// 昔のラーメン写真を探す部品。写真はこのiPhoneの中だけで調べて、どこにも送らない。
///   access：写真を見てよいかの状態（ask が true なら、許可をたずねる）
///   more　：「選んだ写真だけ」のとき、見せる写真を増やす画面を出す
///   scan　：写真を新しい順に調べて、ラーメンらしい写真を「scan」のお知らせで少しずつ渡す
///   stop　：調べるのをやめる
///   settings：設定アプリの「麺歴」を開く
///   image ：1枚を、真ん中を四角に切ったJPEGで渡す
@objc(RamenPhotosPlugin)
public class RamenPhotosPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RamenPhotosPlugin"
    public let jsName = "RamenPhotos"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "access", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "more", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "settings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "image", returnType: CAPPluginReturnPromise)
    ]

    /// 調べている間だけある。やめる印を持つ
    private final class Job { var stop = false }
    private var job: Job?

    // MARK: - 許可

    @objc func access(_ call: CAPPluginCall) {
        let done: (PHAuthorizationStatus) -> Void = { status in
            let name: String
            switch status {
            case .authorized: name = "full"
            case .limited: name = "limited"
            case .notDetermined: name = "ask"
            default: name = "no"
            }
            call.resolve(["state": name, "n": ["full", "limited"].contains(name) ? Self.photos().count : 0])
        }
        if call.getBool("ask") == true {
            PHPhotoLibrary.requestAuthorization(for: .readWrite, handler: done)
        } else {
            done(PHPhotoLibrary.authorizationStatus(for: .readWrite))
        }
    }

    @objc func more(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else { call.reject("画面がありません"); return }
            PHPhotoLibrary.shared().presentLimitedLibraryPicker(from: vc) { _ in call.resolve() }
        }
    }

    @objc func settings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) }
            call.resolve()
        }
    }

    // MARK: - 探す

    /// 画面の写真（スクリーンショット）をのぞいた写真を、新しい順に
    private static func photos() -> PHFetchResult<PHAsset> {
        let o = PHFetchOptions()
        o.predicate = NSPredicate(format: "NOT ((mediaSubtypes & %d) != 0)", PHAssetMediaSubtype.photoScreenshot.rawValue)
        o.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: false)]
        return PHAsset.fetchAssets(with: .image, options: o)
    }

    @objc func scan(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.job == nil else { call.reject("もう調べています"); return }
            let job = Job()
            self.job = job
            UIApplication.shared.isIdleTimerDisabled = true
            DispatchQueue.global(qos: .userInitiated).async {
                let result = self.run(job)
                DispatchQueue.main.async {
                    self.job = nil
                    UIApplication.shared.isIdleTimerDisabled = false
                    call.resolve(result)
                }
            }
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.job?.stop = true; call.resolve() }
    }

    private func run(_ job: Job) -> [String: Any] {
        let list = Self.photos(), total = list.count, step = 24, lock = NSLock()
        var memo = Memo.load(), done = 0, unread = 0, why: [String: Int] = [:]
        while done < total && !job.stop {
            let range = done..<min(done + step, total)
            let part = list.objects(at: IndexSet(integersIn: range))
            var found: [[String: Any]] = []
            DispatchQueue.concurrentPerform(iterations: part.count) { i in
                autoreleasepool {
                    let a = part[i], key = Memo.key(a.localIdentifier)
                    lock.lock()
                    let known = memo.seen.contains(key), old = memo.hit[a.localIdentifier]
                    lock.unlock()
                    var score = old
                    if !known {
                        var err = ""
                        let got = Self.score(a, &err)
                        if !err.isEmpty { lock.lock(); why[err, default: 0] += 1; lock.unlock() }
                        guard let s = got else { lock.lock(); unread += 1; lock.unlock(); return }
                        score = s >= Memo.low ? s : nil
                        lock.lock(); memo.seen.insert(key); memo.hit[a.localIdentifier] = score; lock.unlock()
                    }
                    if let s = score { let x = Self.item(a, s); lock.lock(); found.append(x); lock.unlock() }
                }
            }
            done = range.upperBound
            notifyListeners("scan", data: ["done": done, "total": total, "found": found])
            if done % (step * 80) == 0 { memo.save() }
        }
        memo.save()
        return ["done": done, "total": total, "unread": unread, "stopped": job.stop, "why": why]
    }

    private static func item(_ a: PHAsset, _ s: Float) -> [String: Any] {
        var x: [String: Any] = ["id": a.localIdentifier, "s": Double((s * 100).rounded() / 100), "t": ((a.creationDate ?? Date(timeIntervalSince1970: 0)).timeIntervalSince1970 * 1000).rounded()]
        if let l = a.location, CLLocationCoordinate2DIsValid(l.coordinate), l.coordinate.latitude != 0 || l.coordinate.longitude != 0 {
            x["lat"] = l.coordinate.latitude
            x["lng"] = l.coordinate.longitude
            x["acc"] = l.horizontalAccuracy > 0 ? l.horizontalAccuracy.rounded() : 30
        }
        return x
    }

    /// ラーメンらしさ（0〜1）。写真を読めなかったときは nil（iCloudにだけある写真など。次に調べるとき、もう一度ためす）
    private static func score(_ a: PHAsset, _ err: inout String) -> Float? {
        guard let im = load(a, 360, .quick) ?? load(a, 360, .local) else { err = "写真を読めない"; return nil }
        guard let cg = im.cgImage else { err = "写真の形が違う"; return nil }
        let r = VNClassifyImageRequest()
        #if targetEnvironment(simulator)
        r.usesCPUOnly = true
        #endif
        do { try VNImageRequestHandler(cgImage: cg, orientation: CGImagePropertyOrientation(im.imageOrientation), options: [:]).perform([r]) } catch {
            err = "判定できない：\(error.localizedDescription)"
            #if !targetEnvironment(simulator)
            return nil
            #endif
        }
        #if targetEnvironment(simulator)
        // 仮のiPhoneの画像判定は、どの写真にも同じ答えを返す。Macで出した点を、撮った時刻の秒（点×50）で受け取る（app/check/photos.py）
        return Float(Calendar.current.component(.second, from: a.creationDate ?? Date())) / 50
        #else
        return Self.ramen(r.results ?? [])
        #endif
    }

    /// iPhoneの画像判定の言葉から決める。段階は3つ
    ///   0.8〜　「ラーメン」と判定された
    ///   0.6〜　丼に、汁物か麺が入っている（ラーメンの写真の半分近くは、こちらになる。うどんやそばも混ざる）
    ///   0.2　　食べ物の皿や丼。近くにラーメン店があるときだけ、画面のほうで候補に残す
    /// 境目は、ウィキメディア・コモンズの写真270枚で測って決めた（app/README.md）
    private static func ramen(_ r: [VNClassificationObservation]) -> Float {
        var v: [String: Float] = [:]
        for x in r where x.confidence >= 0.05 { v[x.identifier] = x.confidence }
        func g(_ k: String) -> Float { v[k] ?? 0 }
        if g("ramen") >= 0.1 { return 0.8 + g("ramen") * 0.2 }
        let noodle = max(g("soup"), g("spaghetti"), g("pasta"))
        if g("bowl") >= 0.3 && noodle >= 0.2 { return 0.6 + noodle * 0.15 }
        if g("food") >= 0.2 && max(g("bowl"), g("plate"), g("soup")) >= 0.15 { return 0.2 }
        return 0
    }

    // MARK: - 写真を読む

    /// quick：iPhoneの中にある小さな写真をすぐ返す　local：iPhoneの中にあるもとの写真から作る　cloud：なければiCloudから取り寄せる
    private enum How { case quick, local, cloud }
    /// 裏で呼ぶこと
    private static func load(_ a: PHAsset, _ px: CGFloat, _ how: How) -> UIImage? {
        let o = PHImageRequestOptions()
        o.deliveryMode = how == .quick ? .fastFormat : .highQualityFormat
        o.resizeMode = .fast
        o.isNetworkAccessAllowed = how == .cloud
        let wait = DispatchSemaphore(value: 0)
        var out: UIImage?
        let id = PHImageManager.default().requestImage(for: a, targetSize: CGSize(width: px, height: px), contentMode: .aspectFill, options: o) { im, _ in
            out = im
            wait.signal()
        }
        if wait.wait(timeout: .now() + (how == .cloud ? 25 : 10)) == .timedOut { PHImageManager.default().cancelImageRequest(id); return nil }
        return out
    }

    @objc func image(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else { call.reject("写真の番号がありません"); return }
        let px = CGFloat(min(max(call.getInt("size") ?? 320, 60), 800)), fast = call.getBool("fast") ?? false
        DispatchQueue.global(qos: .userInitiated).async {
            guard let a = PHAsset.fetchAssets(withLocalIdentifiers: [id], options: nil).firstObject,
                  let im = (fast ? Self.load(a, px, .quick) : nil) ?? Self.load(a, px, .local) ?? Self.load(a, px, .cloud), im.size.width > 0, im.size.height > 0 else { call.reject("写真を読めませんでした"); return }
            let k = max(px / im.size.width, px / im.size.height), w = im.size.width * k, h = im.size.height * k
            let f = UIGraphicsImageRendererFormat()
            f.scale = 1
            f.opaque = true
            let sq = UIGraphicsImageRenderer(size: CGSize(width: px, height: px), format: f).image { _ in im.draw(in: CGRect(x: (px - w) / 2, y: (px - h) / 2, width: w, height: h)) }
            guard let d = sq.jpegData(compressionQuality: 0.72) else { call.reject("写真を直せませんでした"); return }
            call.resolve(["d": "data:image/jpeg;base64," + d.base64EncodedString()])
        }
    }
}

/// 前に調べた結果の控え。2回目からは、新しい写真だけ調べればよくなる
private struct Memo: Codable {
    static let version = 1
    /// これより低いものは、ラーメンの候補に入れない
    static let low: Float = 0.1
    var ver = Memo.version
    var seen: Set<UInt64> = []
    var hit: [String: Float] = [:]

    private static var url: URL? {
        guard let d = try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true) else { return nil }
        return d.appendingPathComponent("ramen-photos.json")
    }
    static func load() -> Memo {
        guard let u = url, let d = try? Data(contentsOf: u), let m = try? JSONDecoder().decode(Memo.self, from: d), m.ver == version else { return Memo() }
        return m
    }
    func save() {
        guard let u = Memo.url, let d = try? JSONEncoder().encode(self) else { return }
        try? d.write(to: u, options: .atomic)
    }
    /// 写真の番号を短い数にする（FNV-1a）
    static func key(_ s: String) -> UInt64 { s.utf8.reduce(0xcbf29ce484222325) { ($0 ^ UInt64($1)) &* 0x100000001b3 } }
}

private extension CGImagePropertyOrientation {
    init(_ o: UIImage.Orientation) {
        switch o {
        case .up: self = .up
        case .down: self = .down
        case .left: self = .left
        case .right: self = .right
        case .upMirrored: self = .upMirrored
        case .downMirrored: self = .downMirrored
        case .leftMirrored: self = .leftMirrored
        case .rightMirrored: self = .rightMirrored
        @unknown default: self = .up
        }
    }
}

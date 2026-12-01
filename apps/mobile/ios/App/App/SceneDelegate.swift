import UIKit
import Capacitor
import UserNotifications

@objc(EncounterReceiptClock)
final class EncounterReceiptClock: CAPPlugin, CAPBridgedPlugin {
    let identifier = "EncounterReceiptClock"
    let jsName = "EncounterReceiptClock"
    let pluginMethods = [CAPPluginMethod(name: "postedAt", returnType: CAPPluginReturnPromise)]

    @objc func postedAt(_ call: CAPPluginCall) {
        guard let id = call.getInt("id") else { call.resolve(); return }
        UNUserNotificationCenter.current().getDeliveredNotifications { notifications in
            if let notification = notifications.first(where: { $0.request.identifier == String(id) }) {
                call.resolve(["atWallMs": Int(notification.date.timeIntervalSince1970 * 1000)])
            } else {
                call.resolve()
            }
        }
    }
}

final class EncounterBridgeController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(EncounterReceiptClock())
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = EncounterBridgeController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

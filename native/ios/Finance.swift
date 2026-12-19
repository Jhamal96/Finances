import UIKit
import WebKit

@main
final class App: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = FinanceController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}

// One WKWebView retains the authenticated session, forms and in-flight cloud sync.
final class FinanceController: UIViewController, UITabBarDelegate, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    private let bar = UITabBar()
    private let web = WKWebView()
    private let host = "finance.ajdapp.org"
    private var bottom: NSLayoutConstraint!
    private let solid = UITabBarAppearance()
    private let system = UITabBarAppearance()

    override func viewDidLoad() {
        super.viewDidLoad()
        overrideUserInterfaceStyle = .dark
        view.backgroundColor = UIColor(red: 9/255, green: 13/255, blue: 22/255, alpha: 1)
        solid.configureWithOpaqueBackground()
        solid.backgroundColor = view.backgroundColor
        bar.tintColor = UIColor(red: 56/255, green: 189/255, blue: 248/255, alpha: 1)
        bar.delegate = self
        let entries = [("Home","house"),("Expenses","list.bullet.rectangle"),("Calendar","calendar"),("Plans","creditcard"),("More","ellipsis")]
        bar.items = entries.enumerated().map { i, entry in
            UITabBarItem(title: entry.0, image: UIImage(systemName: entry.1), tag: i)
        }
        bar.isHidden = true
        web.navigationDelegate = self
        web.uiDelegate = self
        web.configuration.userContentController.add(self, name: "financeTabs")
        for child in [web as UIView,bar as UIView] {
            child.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(child)
            child.leadingAnchor.constraint(equalTo: view.leadingAnchor).isActive = true
            child.trailingAnchor.constraint(equalTo: view.trailingAnchor).isActive = true
        }
        let safe = view.safeAreaLayoutGuide
        web.topAnchor.constraint(equalTo: safe.topAnchor).isActive = true
        bar.bottomAnchor.constraint(equalTo: safe.bottomAnchor).isActive = true
        bottom = web.bottomAnchor.constraint(equalTo: safe.bottomAnchor)
        bottom.isActive = true
        web.load(URLRequest(url: URL(string: "https://" + host + "/")!))
    }

    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        guard web.url?.host == host else { return }
        web.evaluateJavaScript("window.financeNavigate?.(\(item.tag))")
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        let origin = message.frameInfo.securityOrigin
        guard message.frameInfo.isMainFrame, origin.host == host, origin.protocol == "https",
              let raw = message.body as? String,
              let state = try? JSONDecoder().decode(TabState.self, from: Data(raw.utf8)),
              let items = bar.items, items.indices.contains(state.index) else { return }
        bar.selectedItem = items[state.index]
        bar.standardAppearance = state.glass ? system : solid
        bar.scrollEdgeAppearance = bar.standardAppearance
        showBar(state.visible)
    }

    private struct TabState: Decodable { let visible: Bool; let index: Int; let glass: Bool }
    private func showBar(_ visible: Bool) {
        bar.isHidden = !visible
        bottom.isActive = false
        bottom = web.bottomAnchor.constraint(equalTo: visible ? bar.topAnchor : view.safeAreaLayoutGuide.bottomAnchor)
        bottom.isActive = true
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) { showBar(false) }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.scheme == "https", url.host == host, url.port == nil, action.targetFrame != nil {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
            if action.navigationType == .linkActivated && ["https","mailto","tel"].contains(url.scheme ?? "") {
                UIApplication.shared.open(url)
            }
        }
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }
}

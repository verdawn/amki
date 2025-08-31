import { clsx } from "keycloakify/tools/clsx";
import type { TemplateProps } from "keycloakify/login/TemplateProps";
import { getKcClsx } from "keycloakify/login/lib/kcClsx";
import type { KcContext } from "../KcContext";
import type { I18n } from "../i18n";

export default function Template(props: TemplateProps<KcContext, I18n>) {
    const {
        displayInfo = false,
        displayMessage = true,
        displayRequiredFields = false,
        headerNode,
        socialProvidersNode = null,
        infoNode = null,
        documentTitle,
        bodyClassName,
        kcContext,
        i18n,
        doUseDefaultCss,
        classes,
        children
    } = props;

    const { kcClsx } = getKcClsx({ doUseDefaultCss, classes });
    const { msg, msgStr } = i18n;
    const { realm, locale, auth, url, message, isAppInitiatedAction } = kcContext;

    return (
        <html className={kcClsx("kcHtmlClass")}>
            <head>
                <meta charSet="utf-8" />
                <meta httpEquiv="Content-Type" content="text/html; charset=UTF-8" />
                <meta name="robots" content="noindex, nofollow" />
                <meta name="viewport" content="width=device-width, initial-scale=1" />
                <title>{documentTitle ?? msgStr("loginTitle")}</title>
                <link rel="icon" href="data:;base64,=" />
                {!doUseDefaultCss && (
                    <>
                        <link rel="stylesheet" type="text/css" href="/login.css" />
                    </>
                )}
            </head>
            <body className={clsx(kcClsx("kcBodyClass"), bodyClassName)}>
                <div className="amki-login-container">
                    {/* Language Selector */}
                    {realm.internationalizationEnabled && (locale?.supported?.length ?? 0) > 1 && (
                        <div className="amki-language-selector">
                            {locale?.supported?.map(l => (
                                <a
                                    key={l.languageTag}
                                    href={l.href}
                                    className={clsx("amki-language-link", {
                                        active: l.languageTag === locale.currentLanguageTag
                                    })}
                                >
                                    {l.label}
                                </a>
                            ))}
                        </div>
                    )}

                    <div className="amki-login-card">
                        {/* Header/Logo */}
                        <div className="amki-logo-container">
                            {headerNode ?? (
                                <>
                                    <div className="amki-logo">
                                        🔐 AMKI
                                    </div>
                                    <p className="amki-welcome">
                                        {realm.displayNameHtml !== undefined ? (
                                            <span dangerouslySetInnerHTML={{
                                                __html: realm.displayNameHtml
                                            }} />
                                        ) : (
                                            realm.displayName || msg("loginWelcome")
                                        )}
                                    </p>
                                </>
                            )}
                        </div>

                        {/* Messages */}
                        {displayMessage && message !== undefined && (message.type !== "warning" || !isAppInitiatedAction) && (
                            <div className={clsx("amki-error", {
                                "amki-success": message.type === "success"
                            })}>
                                <span dangerouslySetInnerHTML={{
                                    __html: message.summary
                                }} />
                            </div>
                        )}

                        {/* Required fields info */}
                        {displayRequiredFields && (
                            <div className="amki-required-fields">
                                <span>* {msg("requiredFields")}</span>
                            </div>
                        )}

                        {/* Main content */}
                        <div id="kc-content">
                            {children}
                        </div>

                        {/* Social providers */}
                        {socialProvidersNode}

                        {/* Info */}
                        {displayInfo && (
                            <div id="kc-info">
                                {infoNode}
                            </div>
                        )}
                    </div>
                </div>
            </body>
        </html>
    );
}
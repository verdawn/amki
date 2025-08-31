import { useState } from "react";
import { clsx } from "keycloakify/tools/clsx";
import { getKcClsx } from "keycloakify/login/lib/kcClsx";
import type { PageProps } from "keycloakify/login/pages/PageProps";
import type { KcContext } from "../../KcContext";
import type { I18n } from "../../i18n";

export default function Login(props: PageProps<Extract<KcContext, { pageId: "login.ftl" }>, I18n>) {
    const { kcContext, i18n, doUseDefaultCss, classes } = props;
    
    const { kcClsx } = getKcClsx({
        doUseDefaultCss,
        classes
    });

    const {
        social,
        realm,
        url,
        usernameHidden,
        login,
        auth,
        registrationDisabled,
        rememberMeDisabled,
        resetPasswordAllowed
    } = kcContext;

    const { msg, msgStr } = i18n;

    const [isLoginButtonDisabled, setIsLoginButtonDisabled] = useState(false);

    return (
        <div id="kc-form">
            <div id="kc-form-wrapper">
                {realm.password && (
                    <form
                        id="kc-form-login"
                        onSubmit={() => {
                            setIsLoginButtonDisabled(true);
                            return true;
                        }}
                        action={url.loginAction}
                        method="post"
                    >
                        <div className="amki-form-group">
                            {!usernameHidden && (
                                <>
                                    <label htmlFor="username" className="amki-label">
                                        {!realm.loginWithEmailAllowed
                                            ? msg("username")
                                            : !realm.registrationEmailAsUsername
                                            ? msg("usernameOrEmail")
                                            : msg("email")}
                                    </label>
                                    <input
                                        tabIndex={1}
                                        id="username"
                                        className="amki-input"
                                        name="username"
                                        defaultValue={login.username ?? ""}
                                        type="text"
                                        autoFocus={true}
                                        autoComplete="off"
                                        spellCheck={false}
                                    />
                                </>
                            )}
                        </div>

                        <div className="amki-form-group">
                            <label htmlFor="password" className="amki-label">
                                {msg("password")}
                            </label>
                            <input
                                tabIndex={2}
                                id="password"
                                className="amki-input"
                                name="password"
                                type="password"
                                autoComplete="off"
                            />
                        </div>

                        <div className="amki-form-group">
                            {!rememberMeDisabled && (
                                <div className="amki-checkbox-container">
                                    <input
                                        tabIndex={3}
                                        id="rememberMe"
                                        name="rememberMe"
                                        type="checkbox"
                                        className="amki-checkbox"
                                        defaultChecked={!!login.rememberMe}
                                    />
                                    <label htmlFor="rememberMe" className="amki-checkbox-label">
                                        {msg("rememberMe")}
                                    </label>
                                </div>
                            )}
                        </div>

                        <div id="kc-form-buttons" className="amki-form-group">
                            <input
                                type="hidden"
                                id="id-hidden-input"
                                name="credentialId"
                                value={auth?.selectedCredential ?? ""}
                            />
                            <button
                                tabIndex={4}
                                className="amki-button"
                                name="login"
                                id="kc-login"
                                type="submit"
                                disabled={isLoginButtonDisabled}
                            >
                                {msg("doLogIn")}
                            </button>
                        </div>
                    </form>
                )}

                {/* Action Links */}
                <div className="amki-links">
                    {!registrationDisabled && (
                        <span>
                            {msg("noAccount")}
                            <a tabIndex={6} href={url.registrationUrl} className="amki-link">
                                {msg("doRegister")}
                            </a>
                        </span>
                    )}
                    {resetPasswordAllowed && (
                        <>
                            {!registrationDisabled && <span> | </span>}
                            <span>
                                <a tabIndex={5} href={url.loginResetCredentialsUrl} className="amki-link">
                                    {msg("doForgotPassword")}
                                </a>
                            </span>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
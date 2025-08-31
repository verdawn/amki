import { lazy, Suspense } from "react";
import type { KcContext } from "./KcContext";
import KcAppBase, { defaultKcProps } from "keycloakify";
import { useI18n } from "./i18n";

const KcLoginTheme = lazy(() => import("./login/KcLoginTheme"));
const KcAccountTheme = lazy(() => import("./account/KcAccountTheme"));

export default function KcApp(props: { kcContext: KcContext }) {
    const { kcContext } = props;

    const i18n = useI18n({ kcContext });

    if (i18n === null) {
        // NOTE: Waiting for the i18n messages to be loaded
        return null;
    }

    const kcProps = {
        ...defaultKcProps,
        kcContext,
        i18n
    };

    return (
        <Suspense>
            {(() => {
                switch (kcContext.themeType) {
                    case "login":
                        return <KcLoginTheme {...kcProps} />;
                    case "account":
                        return <KcAccountTheme {...kcProps} />;
                }
            })()}
        </Suspense>
    );
}

export function KcApp(props: { kcContext?: KcContext }) {
    const { kcContext } = props;

    if (kcContext === undefined) {
        return (
            <div style={{ padding: "20px", textAlign: "center" }}>
                <h1>🔐 AMKI Keycloak Theme</h1>
                <p>개발 환경에서 실행 중입니다.</p>
                <p>실제 Keycloak 환경에서는 로그인 화면이 표시됩니다.</p>
            </div>
        );
    }

    return <KcAppBase kcContext={kcContext} />;
}
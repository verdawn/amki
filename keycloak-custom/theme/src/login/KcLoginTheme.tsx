import { lazy, Suspense } from "react";
import type { KcContext } from "../KcContext";
import type { I18n } from "../i18n";
import DefaultTemplate from "keycloakify/login/Template";
import DefaultLoginPage from "keycloakify/login/pages/Login";
import "./login.css";

const Template = lazy(() => import("./Template"));
const Login = lazy(() => import("./pages/Login"));

export default function KcLoginTheme(props: { kcContext: KcContext; i18n: I18n }) {
    const { kcContext, i18n } = props;

    return (
        <Suspense>
            {(() => {
                switch (kcContext.pageId) {
                    case "login.ftl":
                        return (
                            <Template {...{ kcContext, i18n }} doUseDefaultCss={false}>
                                <Login {...{ kcContext, i18n }} />
                            </Template>
                        );
                    default:
                        return (
                            <DefaultTemplate {...{ kcContext, i18n }} doUseDefaultCss={true}>
                                <DefaultLoginPage {...{ kcContext, i18n }} />
                            </DefaultTemplate>
                        );
                }
            })()}
        </Suspense>
    );
}
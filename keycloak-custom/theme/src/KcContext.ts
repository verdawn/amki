import { getKcContext } from "keycloakify/login";
import type { KcContextExtension, KcContextExtensionPerPage } from "keycloakify/login";

export type KcContextExtensionCustom = {
    // 여기에 커스텀 컨텍스트를 추가할 수 있습니다
    themeName: "amki";
};

export type KcContextExtensionPerPageCustom = KcContextExtensionPerPage.Login<{
    // 특정 페이지에 대한 커스텀 컨텍스트
}>;

export const { kcContext } = getKcContext<
    KcContextExtensionCustom,
    KcContextExtensionPerPageCustom
>({
    // Mock context for development
    mockPageId: "login.ftl",
    mockData: [
        {
            pageId: "login.ftl",
            locale: {
                currentLanguageTag: "ko",
                supported: [
                    { languageTag: "ko", label: "한국어", href: "#" },
                    { languageTag: "en", label: "English", href: "#" }
                ]
            },
            realm: { displayName: "AMKI", displayNameHtml: "AMKI" },
            client: { clientId: "amki-frontend" },
            url: {
                loginUrl: "#",
                registrationUrl: "#"
            },
            messagesPerField: {},
            login: {},
            usernameHidden: false,
            registrationDisabled: false,
            rememberMeDisabled: false,
            resetPasswordAllowed: true,
            socialProviders: []
        }
    ]
});

export type KcContext = NonNullable<typeof kcContext>;
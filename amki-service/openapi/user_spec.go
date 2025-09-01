package openapi

import (
	"net/http"
	"os"

	"github.com/gin-gonic/gin"
)

type OpenAPISpec struct {
	OpenAPI    string                 `json:"openapi"`
	Info       Info                   `json:"info"`
	Servers    []Server               `json:"servers"`
	Paths      map[string]PathItem    `json:"paths"`
	Components Components             `json:"components"`
}

type Info struct {
	Title       string  `json:"title"`
	Description string  `json:"description"`
	Version     string  `json:"version"`
	Contact     Contact `json:"contact"`
}

type Contact struct {
	Name string `json:"name"`
	URL  string `json:"url"`
}

type Server struct {
	URL         string `json:"url"`
	Description string `json:"description"`
}

type PathItem struct {
	Get    *Operation `json:"get,omitempty"`
	Post   *Operation `json:"post,omitempty"`
	Put    *Operation `json:"put,omitempty"`
	Delete *Operation `json:"delete,omitempty"`
}

type Operation struct {
	Tags        []string           `json:"tags,omitempty"`
	Summary     string             `json:"summary"`
	Description string             `json:"description,omitempty"`
	Security    []SecurityRequirement `json:"security,omitempty"`
	Parameters  []Parameter        `json:"parameters,omitempty"`
	RequestBody *RequestBody       `json:"requestBody,omitempty"`
	Responses   map[string]Response `json:"responses"`
}

type SecurityRequirement map[string][]string

type Parameter struct {
	Name        string `json:"name"`
	In          string `json:"in"`
	Required    bool   `json:"required"`
	Description string `json:"description,omitempty"`
	Schema      Schema `json:"schema"`
}

type RequestBody struct {
	Description string             `json:"description,omitempty"`
	Required    bool               `json:"required"`
	Content     map[string]MediaType `json:"content"`
}

type MediaType struct {
	Schema Schema `json:"schema"`
}

type Response struct {
	Description string             `json:"description"`
	Content     map[string]MediaType `json:"content,omitempty"`
}

type Schema struct {
	Type       string            `json:"type,omitempty"`
	Properties map[string]Schema `json:"properties,omitempty"`
	Items      *Schema           `json:"items,omitempty"`
	Required   []string          `json:"required,omitempty"`
	Example    interface{}       `json:"example,omitempty"`
}

type Components struct {
	SecuritySchemes map[string]SecurityScheme `json:"securitySchemes"`
	Schemas         map[string]Schema         `json:"schemas"`
}

type SecurityScheme struct {
	Type         string `json:"type"`
	Scheme       string `json:"scheme,omitempty"`
	BearerFormat string `json:"bearerFormat,omitempty"`
	Description  string `json:"description,omitempty"`
}

func GetUserServiceSpec() *OpenAPISpec {
	jwksURL := os.Getenv("KEYCLOAK_AMKI_JWKS_URL")
	if jwksURL == "" {
		jwksURL = "http://192.168.0.202:8180/realms/amki/protocol/openid-connect/certs"
	}

	return &OpenAPISpec{
		OpenAPI: "3.0.3",
		Info: Info{
			Title:       "AMKI User Service API",
			Description: "AMKI English vocabulary learning platform - User Service APIs for managing words, decks, and study progress with Keycloak authentication.",
			Version:     "1.0.0",
			Contact: Contact{
				Name: "AMKI Development Team",
				URL:  "https://github.com/amki-project/amki-service",
			},
		},
		Servers: []Server{
			{
				URL:         "http://localhost:8081",
				Description: "Development server",
			},
		},
		Paths: map[string]PathItem{
			"/health": {
				Get: &Operation{
					Tags:    []string{"Health"},
					Summary: "Health check",
					Description: "Check if the User Service is running",
					Responses: map[string]Response{
						"200": {
							Description: "Service is healthy",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"status": {Type: "string", Example: "healthy"},
											"message": {Type: "string", Example: "AMKI User Service is running"},
											"auth_provider": {Type: "string", Example: "keycloak"},
											"keycloak_realm": {Type: "string", Example: "amki"},
										},
									},
								},
							},
						},
					},
				},
			},
			"/auth/info": {
				Get: &Operation{
					Tags:    []string{"Authentication"},
					Summary: "Get authentication info",
					Description: "Get Keycloak authentication configuration",
					Responses: map[string]Response{
						"200": {
							Description: "Authentication configuration",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"provider": {Type: "string", Example: "keycloak"},
											"realm": {Type: "string", Example: "amki"},
											"auth_url": {Type: "string", Example: "http://192.168.0.202:8180/realms/amki/protocol/openid-connect/auth"},
											"client_id": {Type: "string", Example: "amki-user-frontend"},
											"message": {Type: "string", Example: "Use Keycloak for authentication. Direct login/register not supported."},
										},
									},
								},
							},
						},
					},
				},
			},
			"/api/profile": {
				Get: &Operation{
					Tags:     []string{"User"},
					Summary:  "Get user profile",
					Description: "Get current user's profile information",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Responses: map[string]Response{
						"200": {
							Description: "User profile",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"user_id": {Type: "string", Example: "f6487992-886d-464e-9925-2f79fd92c1ca"},
											"username": {Type: "string", Example: "kyusik.shin"},
											"email": {Type: "string", Example: "kyusik.shin@verdawn.com"},
											"org_id": {Type: "string", Example: "default"},
										},
									},
								},
							},
						},
						"401": {
							Description: "Unauthorized",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"error": {Type: "string", Example: "Authorization header required"},
										},
									},
								},
							},
						},
					},
				},
			},
			"/api/words": {
				Get: &Operation{
					Tags:     []string{"Words"},
					Summary:  "Get user's words",
					Description: "Get paginated list of user's words with optional filtering",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "page", In: "query", Required: false, Description: "Page number (default: 1)", Schema: Schema{Type: "integer", Example: 1}},
						{Name: "limit", In: "query", Required: false, Description: "Items per page (default: 20)", Schema: Schema{Type: "integer", Example: 20}},
						{Name: "search", In: "query", Required: false, Description: "Search term", Schema: Schema{Type: "string", Example: "apple"}},
						{Name: "category", In: "query", Required: false, Description: "Word category filter", Schema: Schema{Type: "string", Example: "food"}},
					},
					Responses: map[string]Response{
						"200": {
							Description: "List of words",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"words": {
												Type: "array",
												Items: &Schema{
													Type: "object",
													Properties: map[string]Schema{
														"id": {Type: "string", Example: "uuid"},
														"word": {Type: "string", Example: "apple"},
														"definition": {Type: "string", Example: "A fruit"},
														"created_at": {Type: "string", Example: "2024-01-01T00:00:00Z"},
													},
												},
											},
											"pagination": {
												Type: "object",
												Properties: map[string]Schema{
													"page": {Type: "integer", Example: 1},
													"limit": {Type: "integer", Example: 20},
													"total": {Type: "integer", Example: 3000},
													"total_pages": {Type: "integer", Example: 150},
												},
											},
										},
									},
								},
							},
						},
						"401": {Description: "Unauthorized"},
					},
				},
				Post: &Operation{
					Tags:     []string{"Words"},
					Summary:  "Create a new word",
					Description: "Add a new word to user's vocabulary",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					RequestBody: &RequestBody{
						Required: true,
						Content: map[string]MediaType{
							"application/json": {
								Schema: Schema{
									Type: "object",
									Properties: map[string]Schema{
										"word": {Type: "string", Example: "apple"},
										"definition": {Type: "string", Example: "A red or green fruit"},
									},
									Required: []string{"word"},
								},
							},
						},
					},
					Responses: map[string]Response{
						"201": {
							Description: "Word created successfully",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"message": {Type: "string", Example: "Word created successfully"},
											"word_id": {Type: "string", Example: "uuid"},
										},
									},
								},
							},
						},
						"400": {Description: "Bad request"},
						"401": {Description: "Unauthorized"},
					},
				},
			},
			"/api/study/due": {
				Get: &Operation{
					Tags:     []string{"Study"},
					Summary:  "Get due words for study",
					Description: "Get words that are due for review based on spaced repetition algorithm",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "limit", In: "query", Required: false, Description: "Maximum number of words to return", Schema: Schema{Type: "integer", Example: 20}},
					},
					Responses: map[string]Response{
						"200": {
							Description: "Due words",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"words": {
												Type: "array",
												Items: &Schema{
													Type: "object",
													Properties: map[string]Schema{
														"id": {Type: "string"},
														"word": {Type: "string"},
														"definition": {Type: "string"},
														"due_date": {Type: "string"},
														"difficulty": {Type: "number"},
													},
												},
											},
											"total_due": {Type: "integer", Example: 15},
										},
									},
								},
							},
						},
						"401": {Description: "Unauthorized"},
					},
				},
			},
		},
		Components: Components{
			SecuritySchemes: map[string]SecurityScheme{
				"BearerAuth": {
					Type:         "http",
					Scheme:       "bearer",
					BearerFormat: "JWT",
					Description:  "Keycloak JWT token authentication. Get token from: " + jwksURL,
				},
			},
			Schemas: map[string]Schema{
				"Error": {
					Type: "object",
					Properties: map[string]Schema{
						"error": {Type: "string", Example: "Error message"},
					},
					Required: []string{"error"},
				},
			},
		},
	}
}

func UserServiceSpecHandler(c *gin.Context) {
	spec := GetUserServiceSpec()
	c.Header("Content-Type", "application/json")
	c.JSON(http.StatusOK, spec)
}
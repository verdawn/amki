package openapi

import (
	"net/http"
	"os"

	"github.com/gin-gonic/gin"
)

func GetAdminServiceSpec() *OpenAPISpec {
	jwksURL := os.Getenv("KEYCLOAK_AMKI_JWKS_URL")
	if jwksURL == "" {
		jwksURL = "http://192.168.0.202:8180/realms/amki/protocol/openid-connect/certs"
	}

	return &OpenAPISpec{
		OpenAPI: "3.0.3",
		Info: Info{
			Title:       "AMKI Admin Service API",
			Description: "AMKI English vocabulary learning platform - Admin Service APIs for managing users, words, and system administration with Keycloak authentication.",
			Version:     "1.0.0",
			Contact: Contact{
				Name: "AMKI Development Team",
				URL:  "https://github.com/amki-project/amki-service",
			},
		},
		Servers: []Server{
			{
				URL:         "http://localhost:8082",
				Description: "Development server",
			},
		},
		Paths: map[string]PathItem{
			"/health": {
				Get: &Operation{
					Tags:    []string{"Health"},
					Summary: "Health check",
					Description: "Check if the Admin Service is running",
					Responses: map[string]Response{
						"200": {
							Description: "Service is healthy",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"status": {Type: "string", Example: "healthy"},
											"message": {Type: "string", Example: "AMKI Admin Service is running"},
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
			"/admin/auth/login": {
				Post: &Operation{
					Tags:    []string{"Admin Authentication"},
					Summary: "Admin login",
					Description: "Authenticate admin user and receive JWT token",
					RequestBody: &RequestBody{
						Required: true,
						Content: map[string]MediaType{
							"application/json": {
								Schema: Schema{
									Type: "object",
									Properties: map[string]Schema{
										"username": {Type: "string", Example: "admin"},
										"password": {Type: "string", Example: "password"},
									},
									Required: []string{"username", "password"},
								},
							},
						},
					},
					Responses: map[string]Response{
						"200": {
							Description: "Login successful",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"token": {Type: "string", Example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."},
											"expires_at": {Type: "string", Example: "2024-01-01T12:00:00Z"},
										},
									},
								},
							},
						},
						"401": {
							Description: "Invalid credentials",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"error": {Type: "string", Example: "Invalid credentials"},
										},
									},
								},
							},
						},
					},
				},
			},
			"/admin/api/users": {
				Get: &Operation{
					Tags:     []string{"User Management"},
					Summary:  "Get all users",
					Description: "Get paginated list of all users in the system",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "page", In: "query", Required: false, Description: "Page number (default: 1)", Schema: Schema{Type: "integer", Example: 1}},
						{Name: "limit", In: "query", Required: false, Description: "Items per page (default: 20)", Schema: Schema{Type: "integer", Example: 20}},
						{Name: "search", In: "query", Required: false, Description: "Search by username or email", Schema: Schema{Type: "string", Example: "john"}},
					},
					Responses: map[string]Response{
						"200": {
							Description: "List of users",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"users": {
												Type: "array",
												Items: &Schema{
													Type: "object",
													Properties: map[string]Schema{
														"id": {Type: "string", Example: "uuid"},
														"username": {Type: "string", Example: "john.doe"},
														"email": {Type: "string", Example: "john@example.com"},
														"created_at": {Type: "string", Example: "2024-01-01T00:00:00Z"},
														"last_login": {Type: "string", Example: "2024-01-15T10:30:00Z"},
														"word_count": {Type: "integer", Example: 150},
													},
												},
											},
											"pagination": {
												Type: "object",
												Properties: map[string]Schema{
													"page": {Type: "integer", Example: 1},
													"limit": {Type: "integer", Example: 20},
													"total": {Type: "integer", Example: 100},
													"total_pages": {Type: "integer", Example: 5},
												},
											},
										},
									},
								},
							},
						},
						"401": {Description: "Unauthorized"},
						"403": {Description: "Forbidden - Admin access required"},
					},
				},
				Post: &Operation{
					Tags:     []string{"User Management"},
					Summary:  "Create new user",
					Description: "Create a new user account",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					RequestBody: &RequestBody{
						Required: true,
						Content: map[string]MediaType{
							"application/json": {
								Schema: Schema{
									Type: "object",
									Properties: map[string]Schema{
										"username": {Type: "string", Example: "new.user"},
										"email": {Type: "string", Example: "new.user@example.com"},
										"password": {Type: "string", Example: "secure_password123"},
									},
									Required: []string{"username", "email", "password"},
								},
							},
						},
					},
					Responses: map[string]Response{
						"201": {
							Description: "User created successfully",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"message": {Type: "string", Example: "User created successfully"},
											"user_id": {Type: "string", Example: "uuid"},
										},
									},
								},
							},
						},
						"400": {Description: "Bad request - Invalid input"},
						"401": {Description: "Unauthorized"},
						"409": {Description: "Conflict - User already exists"},
					},
				},
			},
			"/admin/api/words": {
				Get: &Operation{
					Tags:     []string{"Word Management"},
					Summary:  "Get all words",
					Description: "Get paginated list of all words in the system across all users",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "page", In: "query", Required: false, Description: "Page number (default: 1)", Schema: Schema{Type: "integer", Example: 1}},
						{Name: "limit", In: "query", Required: false, Description: "Items per page (default: 50)", Schema: Schema{Type: "integer", Example: 50}},
						{Name: "search", In: "query", Required: false, Description: "Search by word or definition", Schema: Schema{Type: "string", Example: "apple"}},
						{Name: "status", In: "query", Required: false, Description: "Filter by word status", Schema: Schema{Type: "string", Example: "active"}},
						{Name: "user_id", In: "query", Required: false, Description: "Filter by user ID", Schema: Schema{Type: "string", Example: "uuid"}},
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
														"definition": {Type: "string", Example: "A red or green fruit"},
														"user_id": {Type: "string", Example: "uuid"},
														"username": {Type: "string", Example: "john.doe"},
														"status": {Type: "string", Example: "active"},
														"created_at": {Type: "string", Example: "2024-01-01T00:00:00Z"},
														"difficulty": {Type: "number", Example: 2.5},
													},
												},
											},
											"pagination": {
												Type: "object",
												Properties: map[string]Schema{
													"page": {Type: "integer", Example: 1},
													"limit": {Type: "integer", Example: 50},
													"total": {Type: "integer", Example: 15000},
													"total_pages": {Type: "integer", Example: 300},
												},
											},
										},
									},
								},
							},
						},
						"401": {Description: "Unauthorized"},
						"403": {Description: "Forbidden - Admin access required"},
					},
				},
				Post: &Operation{
					Tags:     []string{"Word Management"},
					Summary:  "Create word for user",
					Description: "Create a new word and assign it to a specific user",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					RequestBody: &RequestBody{
						Required: true,
						Content: map[string]MediaType{
							"application/json": {
								Schema: Schema{
									Type: "object",
									Properties: map[string]Schema{
										"word": {Type: "string", Example: "vocabulary"},
										"definition": {Type: "string", Example: "The body of words used in a particular language"},
										"user_id": {Type: "string", Example: "uuid"},
										"category": {Type: "string", Example: "education"},
									},
									Required: []string{"word", "user_id"},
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
						"400": {Description: "Bad request - Invalid input"},
						"401": {Description: "Unauthorized"},
						"404": {Description: "User not found"},
					},
				},
			},
			"/admin/api/words/{id}": {
				Put: &Operation{
					Tags:     []string{"Word Management"},
					Summary:  "Update word",
					Description: "Update an existing word's information",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "id", In: "path", Required: true, Description: "Word ID", Schema: Schema{Type: "string", Example: "uuid"}},
					},
					RequestBody: &RequestBody{
						Required: true,
						Content: map[string]MediaType{
							"application/json": {
								Schema: Schema{
									Type: "object",
									Properties: map[string]Schema{
										"word": {Type: "string", Example: "vocabulary"},
										"definition": {Type: "string", Example: "Updated definition"},
										"status": {Type: "string", Example: "active"},
										"category": {Type: "string", Example: "education"},
									},
								},
							},
						},
					},
					Responses: map[string]Response{
						"200": {
							Description: "Word updated successfully",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"message": {Type: "string", Example: "Word updated successfully"},
										},
									},
								},
							},
						},
						"400": {Description: "Bad request - Invalid input"},
						"401": {Description: "Unauthorized"},
						"404": {Description: "Word not found"},
					},
				},
				Delete: &Operation{
					Tags:     []string{"Word Management"},
					Summary:  "Delete word",
					Description: "Permanently delete a word from the system",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "id", In: "path", Required: true, Description: "Word ID", Schema: Schema{Type: "string", Example: "uuid"}},
					},
					Responses: map[string]Response{
						"200": {
							Description: "Word deleted successfully",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"message": {Type: "string", Example: "Word deleted successfully"},
										},
									},
								},
							},
						},
						"401": {Description: "Unauthorized"},
						"404": {Description: "Word not found"},
					},
				},
			},
			"/admin/api/decks": {
				Get: &Operation{
					Tags:     []string{"Deck Management"},
					Summary:  "Get all decks",
					Description: "Get list of all public and private decks",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "page", In: "query", Required: false, Description: "Page number", Schema: Schema{Type: "integer", Example: 1}},
						{Name: "limit", In: "query", Required: false, Description: "Items per page", Schema: Schema{Type: "integer", Example: 20}},
						{Name: "type", In: "query", Required: false, Description: "Deck type (public/private)", Schema: Schema{Type: "string", Example: "public"}},
					},
					Responses: map[string]Response{
						"200": {
							Description: "List of decks",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"decks": {
												Type: "array",
												Items: &Schema{
													Type: "object",
													Properties: map[string]Schema{
														"id": {Type: "string", Example: "uuid"},
														"name": {Type: "string", Example: "Basic Vocabulary"},
														"description": {Type: "string", Example: "Essential English words"},
														"is_public": {Type: "boolean", Example: true},
														"word_count": {Type: "integer", Example: 50},
														"creator_id": {Type: "string", Example: "uuid"},
														"created_at": {Type: "string", Example: "2024-01-01T00:00:00Z"},
													},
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
			},
		},
		Components: Components{
			SecuritySchemes: map[string]SecurityScheme{
				"BearerAuth": {
					Type:         "http",
					Scheme:       "bearer",
					BearerFormat: "JWT",
					Description:  "Keycloak JWT token authentication for admin access. Get token from: " + jwksURL,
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
				"User": {
					Type: "object",
					Properties: map[string]Schema{
						"id": {Type: "string", Example: "uuid"},
						"username": {Type: "string", Example: "john.doe"},
						"email": {Type: "string", Example: "john@example.com"},
						"created_at": {Type: "string", Example: "2024-01-01T00:00:00Z"},
						"last_login": {Type: "string", Example: "2024-01-15T10:30:00Z"},
						"word_count": {Type: "integer", Example: 150},
					},
				},
				"Word": {
					Type: "object",
					Properties: map[string]Schema{
						"id": {Type: "string", Example: "uuid"},
						"word": {Type: "string", Example: "apple"},
						"definition": {Type: "string", Example: "A red or green fruit"},
						"user_id": {Type: "string", Example: "uuid"},
						"status": {Type: "string", Example: "active"},
						"created_at": {Type: "string", Example: "2024-01-01T00:00:00Z"},
						"difficulty": {Type: "number", Example: 2.5},
					},
				},
			},
		},
	}
}

func AdminServiceSpecHandler(c *gin.Context) {
	spec := GetAdminServiceSpec()
	c.Header("Content-Type", "application/json")
	c.JSON(http.StatusOK, spec)
}
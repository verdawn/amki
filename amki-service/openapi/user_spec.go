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
	Type        string            `json:"type,omitempty"`
	Format      string            `json:"format,omitempty"`
	Description string            `json:"description,omitempty"`
	Properties  map[string]Schema `json:"properties,omitempty"`
	Items       *Schema           `json:"items,omitempty"`
	Required    []string          `json:"required,omitempty"`
	Example     interface{}       `json:"example,omitempty"`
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
			"/api/words/{id}": {
				Put: &Operation{
					Tags:     []string{"Words"},
					Summary:  "Update a word",
					Description: "Update word definitions and metadata",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "id", In: "path", Required: true, Description: "Word ID", Schema: Schema{Type: "integer", Example: 123}},
					},
					RequestBody: &RequestBody{
						Required: true,
						Content: map[string]MediaType{
							"application/json": {
								Schema: Schema{
									Type: "object",
									Properties: map[string]Schema{
										"korean_def": {Type: "string", Example: "사과 (과일)"},
										"english_def": {Type: "string", Example: "A red or green fruit"},
										"etymology": {Type: "string", Example: "From Old English æppel"},
										"pronunciation": {Type: "string", Example: "/ˈæpəl/"},
										"synonyms": {Type: "string", Example: "fruit"},
										"antonyms": {Type: "string", Example: ""},
										"derivatives": {Type: "string", Example: "applesauce, apple pie"},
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
						"400": {Description: "Bad request"},
						"401": {Description: "Unauthorized"},
						"404": {Description: "Word not found"},
					},
				},
				Delete: &Operation{
					Tags:     []string{"Words"},
					Summary:  "Delete a word",
					Description: "Delete a word from user's vocabulary",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "id", In: "path", Required: true, Description: "Word ID", Schema: Schema{Type: "integer", Example: 123}},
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
			"/api/public-decks": {
				Get: &Operation{
					Tags:     []string{"Decks"},
					Summary:  "Get public decks",
					Description: "Get list of public decks created by administrators",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "page", In: "query", Required: false, Description: "Page number", Schema: Schema{Type: "integer", Example: 1}},
						{Name: "limit", In: "query", Required: false, Description: "Items per page", Schema: Schema{Type: "integer", Example: 20}},
						{Name: "search", In: "query", Required: false, Description: "Search term for deck name or description", Schema: Schema{Type: "string"}},
					},
					Responses: map[string]Response{
						"200": {
							Description: "List of public decks",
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
														"id": {Type: "integer"},
														"name": {Type: "string"},
														"description": {Type: "string"},
														"word_count": {Type: "integer"},
														"usage_count": {Type: "integer"},
														"created_at": {Type: "string", Format: "date-time"},
													},
												},
											},
											"total": {Type: "integer"},
											"page": {Type: "integer"},
											"limit": {Type: "integer"},
										},
									},
								},
							},
						},
						"401": {Description: "Unauthorized"},
					},
				},
			},
			"/api/public-decks/{id}/copy": {
				Post: &Operation{
					Tags:     []string{"Decks"},
					Summary:  "Copy public deck to personal collection",
					Description: "Create a personal copy of a public deck",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "id", In: "path", Required: true, Description: "Public deck ID", Schema: Schema{Type: "integer"}},
					},
					RequestBody: &RequestBody{
						Required: false,
						Content: map[string]MediaType{
							"application/json": {
								Schema: Schema{
									Type: "object",
									Properties: map[string]Schema{
										"name": {Type: "string", Description: "Custom name for the copied deck"},
										"description": {Type: "string", Description: "Custom description for the copied deck"},
									},
								},
							},
						},
					},
					Responses: map[string]Response{
						"201": {
							Description: "Deck copied successfully",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"message": {Type: "string"},
											"deck": {
												Type: "object",
												Properties: map[string]Schema{
													"id": {Type: "integer"},
													"name": {Type: "string"},
													"description": {Type: "string"},
													"word_count": {Type: "integer"},
													"is_public": {Type: "boolean"},
													"original_deck_id": {Type: "integer"},
													"created_at": {Type: "string", Format: "date-time"},
												},
											},
										},
									},
								},
							},
						},
						"400": {Description: "Invalid deck ID"},
						"401": {Description: "Unauthorized"},
						"404": {Description: "Public deck not found"},
					},
				},
			},
			"/api/decks": {
				Get: &Operation{
					Tags:     []string{"Decks"},
					Summary:  "Get user's personal decks",
					Description: "Get list of user's personal decks",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "page", In: "query", Required: false, Description: "Page number", Schema: Schema{Type: "integer", Example: 1}},
						{Name: "limit", In: "query", Required: false, Description: "Items per page", Schema: Schema{Type: "integer", Example: 20}},
					},
					Responses: map[string]Response{
						"200": {
							Description: "List of user's decks",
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
														"id": {Type: "integer"},
														"name": {Type: "string"},
														"description": {Type: "string"},
														"word_count": {Type: "integer"},
														"is_public": {Type: "boolean"},
														"created_at": {Type: "string", Format: "date-time"},
													},
												},
											},
											"total": {Type: "integer"},
										},
									},
								},
							},
						},
						"401": {Description: "Unauthorized"},
					},
				},
				Post: &Operation{
					Tags:     []string{"Decks"},
					Summary:  "Create a new personal deck",
					Description: "Create a new personal deck for the user",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					RequestBody: &RequestBody{
						Required: true,
						Content: map[string]MediaType{
							"application/json": {
								Schema: Schema{
									Type: "object",
									Properties: map[string]Schema{
										"name": {Type: "string", Example: "My Vocabulary"},
										"description": {Type: "string", Example: "Personal vocabulary deck"},
									},
									Required: []string{"name"},
								},
							},
						},
					},
					Responses: map[string]Response{
						"201": {
							Description: "Deck created successfully",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"message": {Type: "string"},
											"deck_id": {Type: "integer"},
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
			"/api/decks/{id}": {
				Get: &Operation{
					Tags:     []string{"Decks"},
					Summary:  "Get a deck",
					Description: "Get a specific deck with its words",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "id", In: "path", Required: true, Description: "Deck ID", Schema: Schema{Type: "integer", Example: 1}},
					},
					Responses: map[string]Response{
						"200": {
							Description: "Deck details with words",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"id": {Type: "integer"},
											"name": {Type: "string"},
											"description": {Type: "string"},
											"is_public": {Type: "boolean"},
											"is_owner": {Type: "boolean"},
											"is_added": {Type: "boolean"},
											"word_count": {Type: "integer"},
											"created_at": {Type: "string", Format: "date-time"},
											"words": {
												Type: "array",
												Items: &Schema{
													Type: "object",
													Properties: map[string]Schema{
														"id": {Type: "integer"},
														"word": {Type: "string"},
														"definition": {Type: "string"},
														"korean_def": {Type: "string"},
														"english_def": {Type: "string"},
													},
												},
											},
										},
									},
								},
							},
						},
						"401": {Description: "Unauthorized"},
						"404": {Description: "Deck not found"},
					},
				},
				Delete: &Operation{
					Tags:     []string{"Decks"},
					Summary:  "Delete a personal deck",
					Description: "Delete user's personal deck",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "id", In: "path", Required: true, Description: "Deck ID", Schema: Schema{Type: "integer"}},
					},
					Responses: map[string]Response{
						"200": {
							Description: "Deck deleted successfully",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"message": {Type: "string"},
										},
									},
								},
							},
						},
						"401": {Description: "Unauthorized"},
						"404": {Description: "Deck not found"},
					},
				},
			},
			"/api/decks/{id}/words": {
				Post: &Operation{
					Tags:     []string{"Decks"},
					Summary:  "Add word to deck",
					Description: "Add a word to a specific deck",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "id", In: "path", Required: true, Description: "Deck ID", Schema: Schema{Type: "integer", Example: 1}},
					},
					RequestBody: &RequestBody{
						Required: true,
						Content: map[string]MediaType{
							"application/json": {
								Schema: Schema{
									Type: "object",
									Properties: map[string]Schema{
										"word_id": {Type: "integer", Example: 123},
									},
									Required: []string{"word_id"},
								},
							},
						},
					},
					Responses: map[string]Response{
						"201": {
							Description: "Word added to deck successfully",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"message": {Type: "string", Example: "Word added to deck successfully"},
										},
									},
								},
							},
						},
						"400": {Description: "Bad request"},
						"401": {Description: "Unauthorized"},
						"404": {Description: "Deck or word not found"},
					},
				},
			},
			"/api/decks/{id}/words/{word_id}": {
				Delete: &Operation{
					Tags:     []string{"Decks"},
					Summary:  "Remove word from deck",
					Description: "Remove a word from a specific deck",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "id", In: "path", Required: true, Description: "Deck ID", Schema: Schema{Type: "integer", Example: 1}},
						{Name: "word_id", In: "path", Required: true, Description: "Word ID", Schema: Schema{Type: "integer", Example: 123}},
					},
					Responses: map[string]Response{
						"200": {
							Description: "Word removed from deck successfully",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"message": {Type: "string", Example: "Word removed from deck successfully"},
										},
									},
								},
							},
						},
						"401": {Description: "Unauthorized"},
						"404": {Description: "Deck or word not found"},
					},
				},
			},
			"/api/analytics/learning": {
				Get: &Operation{
					Tags:     []string{"Analytics"},
					Summary:  "Get learning analytics",
					Description: "Get comprehensive learning statistics and analytics",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Responses: map[string]Response{
						"200": {
							Description: "Learning analytics data",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"total_words": {Type: "integer", Example: 150},
											"studied_words": {Type: "integer", Example: 45},
											"progress_rate": {Type: "number", Example: 30.0},
											"daily_streak": {Type: "integer", Example: 7},
											"weekly_study_time": {Type: "integer", Example: 120},
											"accuracy_rate": {Type: "number", Example: 85.5},
											"level_distribution": {
												Type: "object",
												Properties: map[string]Schema{
													"beginner": {Type: "integer", Example: 20},
													"intermediate": {Type: "integer", Example: 15},
													"advanced": {Type: "integer", Example: 10},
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
			"/api/study/session": {
				Get: &Operation{
					Tags:     []string{"Study"},
					Summary:  "Get study session",
					Description: "Get a study session with cards based on spaced repetition algorithm and user preferences",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "decks", In: "query", Required: false, Description: "Comma-separated deck IDs to include", Schema: Schema{Type: "string", Example: "1,2,3"}},
						{Name: "limit", In: "query", Required: false, Description: "Maximum number of cards to return", Schema: Schema{Type: "integer", Example: 70}},
						{Name: "new_cards_limit", In: "query", Required: false, Description: "Maximum number of new cards", Schema: Schema{Type: "integer", Example: 20}},
						{Name: "review_cards_limit", In: "query", Required: false, Description: "Maximum number of review cards", Schema: Schema{Type: "integer", Example: 50}},
						{Name: "mode", In: "query", Required: false, Description: "Study mode (korean/english)", Schema: Schema{Type: "string", Example: "korean"}},
						{Name: "extra_percentage", In: "query", Required: false, Description: "Extra cards percentage", Schema: Schema{Type: "integer", Example: 20}},
						{Name: "extra_days", In: "query", Required: false, Description: "Extra days for due cards", Schema: Schema{Type: "integer", Example: 3}},
					},
					Responses: map[string]Response{
						"200": {
							Description: "Study session cards",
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
														"id": {Type: "integer"},
														"word": {Type: "string"},
														"korean_def": {Type: "string"},
														"english_def": {Type: "string"},
														"pronunciation": {Type: "string"},
														"etymology": {Type: "string"},
														"status": {Type: "string"},
														"created_at": {Type: "string", Format: "date-time"},
														"updated_at": {Type: "string", Format: "date-time"},
														"synonyms": {
															Type: "array",
															Items: &Schema{
																Type: "object",
																Properties: map[string]Schema{
																	"id": {Type: "integer"},
																	"word_id": {Type: "integer"},
																	"synonym": {Type: "string"},
																},
															},
														},
														"antonyms": {
															Type: "array",
															Items: &Schema{
																Type: "object",
																Properties: map[string]Schema{
																	"id": {Type: "integer"},
																	"word_id": {Type: "integer"},
																	"antonym": {Type: "string"},
																},
															},
														},
														"derivatives": {
															Type: "array",
															Items: &Schema{
																Type: "object",
																Properties: map[string]Schema{
																	"id": {Type: "integer"},
																	"word_id": {Type: "integer"},
																	"derivative": {Type: "string"},
																},
															},
														},
														"user_progress": {
															Type: "object",
															Properties: map[string]Schema{
																"id": {Type: "integer"},
																"keycloak_user_id": {Type: "string"},
																"word_id": {Type: "integer"},
																"familiarity": {Type: "integer"},
																"last_reviewed": {Type: "string", Format: "date-time"},
																"next_review": {Type: "string", Format: "date-time"},
																"review_count": {Type: "integer"},
																"correct_count": {Type: "integer"},
																"interval_days": {Type: "number"},
																"ease_factor": {Type: "number"},
																"mastery_level": {Type: "number"},
																"confidence_score": {Type: "number"},
															},
														},
													},
												},
											},
											"is_extra_study": {Type: "boolean"},
											"message": {Type: "string"},
										},
									},
								},
							},
						},
						"401": {Description: "Unauthorized"},
						"400": {Description: "Bad request"},
					},
				},
			},
			"/api/study/stats": {
				Get: &Operation{
					Tags:     []string{"Study"},
					Summary:  "Get study statistics",
					Description: "Get comprehensive study statistics for the user including retention rate and progress",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Responses: map[string]Response{
						"200": {
							Description: "Study statistics",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"total_words": {Type: "integer", Description: "Total number of words in user's collection"},
											"mastered_words": {Type: "integer", Description: "Number of mastered words (familiarity >= 5)"},
											"due_words": {Type: "integer", Description: "Number of words due for review"},
											"retention_rate": {Type: "number", Description: "Overall retention rate (0.0 - 1.0)"},
											"familiarity_distribution": {
												Type: "object",
												Description: "Distribution of words by familiarity level",
												Properties: map[string]Schema{
													"0": {Type: "integer"},
													"1": {Type: "integer"},
													"2": {Type: "integer"},
													"3": {Type: "integer"},
													"4": {Type: "integer"},
													"5": {Type: "integer"},
												},
											},
											"weekly_stats": {
												Type: "object",
												Properties: map[string]Schema{
													"sessions": {Type: "integer", Description: "Study sessions in last 7 days"},
													"words_studied": {Type: "integer", Description: "Words studied in last 7 days"},
													"correct_answers": {Type: "integer", Description: "Correct answers in last 7 days"},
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
			"/api/study/answer": {
				Post: &Operation{
					Tags:     []string{"Study"},
					Summary:  "Submit study answer",
					Description: "Submit an answer for a studied word and update spaced repetition schedule",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					RequestBody: &RequestBody{
						Required: true,
						Content: map[string]MediaType{
							"application/json": {
								Schema: Schema{
									Type: "object",
									Required: []string{"word_id", "is_correct", "study_mode"},
									Properties: map[string]Schema{
										"word_id": {Type: "integer", Description: "ID of the word being studied"},
										"is_correct": {Type: "boolean", Description: "Whether the answer was correct"},
										"study_mode": {Type: "string", Description: "Study mode used", Example: "korean"},
										"confidence": {Type: "integer", Description: "Confidence level (1-5)"},
										"response_time": {Type: "integer", Description: "Response time in milliseconds"},
									},
								},
							},
						},
					},
					Responses: map[string]Response{
						"200": {
							Description: "Answer submitted successfully",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"message": {Type: "string"},
											"word_progress": {
												Type: "object",
												Properties: map[string]Schema{
													"word_id": {Type: "integer"},
													"familiarity": {Type: "integer"},
													"next_review": {Type: "string", Description: "ISO 8601 timestamp"},
													"interval_days": {Type: "number"},
													"ease_factor": {Type: "number"},
													"review_count": {Type: "integer"},
													"correct_count": {Type: "integer"},
													"confidence": {Type: "number"},
												},
											},
											"next_review_in_hours": {Type: "integer", Description: "Hours until next review"},
										},
									},
								},
							},
						},
						"400": {Description: "Bad request"},
						"401": {Description: "Unauthorized"},
						"404": {Description: "Word not found for this user"},
					},
				},
			},
			"/api/study/sessions": {
				Post: &Operation{
					Tags:     []string{"Study"},
					Summary:  "Start study session",
					Description: "Create a new study session",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					RequestBody: &RequestBody{
						Required: true,
						Content: map[string]MediaType{
							"application/json": {
								Schema: Schema{
									Type: "object",
									Required: []string{"mode"},
									Properties: map[string]Schema{
										"deck_id": {Type: "integer", Description: "Optional deck ID to study from"},
										"mode": {Type: "string", Description: "Study mode (korean or english)"},
									},
								},
							},
						},
					},
					Responses: map[string]Response{
						"201": {
							Description: "Study session created",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"id": {Type: "integer", Description: "Session ID"},
											"deck_id": {Type: "integer"},
											"mode": {Type: "string"},
											"started_at": {Type: "string", Description: "ISO 8601 timestamp"},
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
			"/api/study/sessions/{id}/complete": {
				Put: &Operation{
					Tags:     []string{"Study"},
					Summary:  "Complete study session",
					Description: "Mark a study session as completed with results",
					Security: []SecurityRequirement{{"BearerAuth": {}}},
					Parameters: []Parameter{
						{Name: "id", In: "path", Required: true, Description: "Session ID", Schema: Schema{Type: "string"}},
					},
					RequestBody: &RequestBody{
						Required: true,
						Content: map[string]MediaType{
							"application/json": {
								Schema: Schema{
									Type: "object",
									Properties: map[string]Schema{
										"words_studied": {Type: "integer", Description: "Number of words studied"},
										"correct_answers": {Type: "integer", Description: "Number of correct answers"},
									},
								},
							},
						},
					},
					Responses: map[string]Response{
						"200": {
							Description: "Session completed successfully",
							Content: map[string]MediaType{
								"application/json": {
									Schema: Schema{
										Type: "object",
										Properties: map[string]Schema{
											"id": {Type: "integer"},
											"completed_at": {Type: "string", Description: "ISO 8601 timestamp"},
											"words_studied": {Type: "integer"},
											"correct_answers": {Type: "integer"},
											"session_duration": {Type: "integer", Description: "Duration in seconds"},
										},
									},
								},
							},
						},
						"400": {Description: "Bad request"},
						"401": {Description: "Unauthorized"},
						"404": {Description: "Session not found"},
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
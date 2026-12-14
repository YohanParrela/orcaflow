
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "ai_generations": {
                  Row: {
                    "completion_tokens": number | null,"created_at": string,"error": string | null,"id": string,"input": string,"kind": string,"latency_ms": number | null,"model": string | null,"organization_id": string,"output": Json | null,"prompt_tokens": number | null,"status": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "completion_tokens"?: number | null,"created_at"?: string,"error"?: string | null,"id"?: string,"input": string,"kind"?: string,"latency_ms"?: number | null,"model"?: string | null,"organization_id": string,"output"?: Json | null,"prompt_tokens"?: number | null,"status"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "completion_tokens"?: number | null,"created_at"?: string,"error"?: string | null,"id"?: string,"input"?: string,"kind"?: string,"latency_ms"?: number | null,"model"?: string | null,"organization_id"?: string,"output"?: Json | null,"prompt_tokens"?: number | null,"status"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_generations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"billing_events": {
                  Row: {
                    "error": string | null,"event": string,"event_id": string,"payload": NonNullable<Json>,"processed_at": string | null,"received_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "error"?: string | null,"event": string,"event_id": string,"payload": NonNullable<Json>,"processed_at"?: string | null,"received_at"?: string
                  }
                  Update: {
                    "error"?: string | null,"event"?: string,"event_id"?: string,"payload"?: NonNullable<Json>,"processed_at"?: string | null,"received_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"catalog_categories": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"organization_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"organization_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"organization_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "catalog_categories_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"catalog_items": {
                  Row: {
                    "category_id": string | null,"created_at": string,"description": string | null,"id": string,"is_active": boolean,"kind": Database["public"]['Enums']["item_kind"],"name": string,"organization_id": string,"unit": string,"unit_price_cents": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"kind"?: Database["public"]['Enums']["item_kind"],"name": string,"organization_id": string,"unit"?: string,"unit_price_cents"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"kind"?: Database["public"]['Enums']["item_kind"],"name"?: string,"organization_id"?: string,"unit"?: string,"unit_price_cents"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "catalog_items_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "catalog_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "catalog_items_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"clients": {
                  Row: {
                    "address": NonNullable<Json>,"company": string | null,"created_at": string,"created_by": string | null,"document": string | null,"email": string | null,"id": string,"name": string,"notes": string | null,"organization_id": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: NonNullable<Json>,"company"?: string | null,"created_at"?: string,"created_by"?: string | null,"document"?: string | null,"email"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"organization_id": string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: NonNullable<Json>,"company"?: string | null,"created_at"?: string,"created_by"?: string | null,"document"?: string | null,"email"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"organization_id"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clients_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"organization_id": string,"revoked_at": string | null,"role": Database["public"]['Enums']["member_role"],"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"organization_id": string,"revoked_at"?: string | null,"role": Database["public"]['Enums']["member_role"],"token_hash": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"organization_id"?: string,"revoked_at"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "created_at": string,"organization_id": string,"role": Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"organization_id": string,"role"?: Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"organization_id"?: string,"role"?: Database["public"]['Enums']["member_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "actor_name": string | null,"created_at": string,"id": string,"kind": string,"message": string | null,"organization_id": string,"quote_id": string | null,"read_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_name"?: string | null,"created_at"?: string,"id"?: string,"kind": string,"message"?: string | null,"organization_id": string,"quote_id"?: string | null,"read_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "actor_name"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"message"?: string | null,"organization_id"?: string,"quote_id"?: string | null,"read_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    }
                  ]
                },"org_counters": {
                  Row: {
                    "last_quote_number": number,"organization_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "last_quote_number"?: number,"organization_id": string
                  }
                  Update: {
                    "last_quote_number"?: number,"organization_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_counters_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "address": NonNullable<Json>,"brand_color": string,"created_at": string,"defaults": NonNullable<Json>,"document": string | null,"email": string | null,"id": string,"logo_path": string | null,"name": string,"onboarded_at": string | null,"phone": string | null,"plan_id": string,"trade_name": string | null,"updated_at": string,"website": string | null,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: NonNullable<Json>,"brand_color"?: string,"created_at"?: string,"defaults"?: NonNullable<Json>,"document"?: string | null,"email"?: string | null,"id"?: string,"logo_path"?: string | null,"name": string,"onboarded_at"?: string | null,"phone"?: string | null,"plan_id"?: string,"trade_name"?: string | null,"updated_at"?: string,"website"?: string | null,"whatsapp"?: string | null
                  }
                  Update: {
                    "address"?: NonNullable<Json>,"brand_color"?: string,"created_at"?: string,"defaults"?: NonNullable<Json>,"document"?: string | null,"email"?: string | null,"id"?: string,"logo_path"?: string | null,"name"?: string,"onboarded_at"?: string | null,"phone"?: string | null,"plan_id"?: string,"trade_name"?: string | null,"updated_at"?: string,"website"?: string | null,"whatsapp"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "organizations_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "created_at": string,"description": string | null,"id": string,"is_public": boolean,"limits": NonNullable<Json>,"name": string,"price_cents": number,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"id": string,"is_public"?: boolean,"limits"?: NonNullable<Json>,"name": string,"price_cents"?: number,"sort_order"?: number
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"is_public"?: boolean,"limits"?: NonNullable<Json>,"name"?: string,"price_cents"?: number,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"email_notifications": boolean,"full_name": string | null,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"email_notifications"?: boolean,"full_name"?: string | null,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"email_notifications"?: boolean,"full_name"?: string | null,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"quote_activities": {
                  Row: {
                    "actor_id": string | null,"actor_type": Database["public"]['Enums']["actor_type"],"created_at": string,"data": NonNullable<Json>,"event": string,"id": number,"organization_id": string,"quote_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"actor_type"?: Database["public"]['Enums']["actor_type"],"created_at"?: string,"data"?: NonNullable<Json>,"event": string,"id"?: never,"organization_id": string,"quote_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"actor_type"?: Database["public"]['Enums']["actor_type"],"created_at"?: string,"data"?: NonNullable<Json>,"event"?: string,"id"?: never,"organization_id"?: string,"quote_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_activities_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_activities_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    }
                  ]
                },"quote_items": {
                  Row: {
                    "catalog_item_id": string | null,"description": string,"id": string,"kind": Database["public"]['Enums']["item_kind"],"organization_id": string,"position": number,"quantity_milli": number,"quote_id": string,"total_cents": number,"unit": string,"unit_price_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "catalog_item_id"?: string | null,"description": string,"id"?: string,"kind"?: Database["public"]['Enums']["item_kind"],"organization_id": string,"position"?: number,"quantity_milli": number,"quote_id": string,"total_cents": number,"unit"?: string,"unit_price_cents": number
                  }
                  Update: {
                    "catalog_item_id"?: string | null,"description"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["item_kind"],"organization_id"?: string,"position"?: number,"quantity_milli"?: number,"quote_id"?: string,"total_cents"?: number,"unit"?: string,"unit_price_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_items_catalog_item_id_fkey"
      columns: ["catalog_item_id"]
isOneToOne: false
      referencedRelation: "catalog_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_items_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_items_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    }
                  ]
                },"quote_public_links": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"last_viewed_at": string | null,"organization_id": string,"quote_id": string,"revoked_at": string | null,"token_ciphertext": string | null,"token_hash": string,"view_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"last_viewed_at"?: string | null,"organization_id": string,"quote_id": string,"revoked_at"?: string | null,"token_ciphertext"?: string | null,"token_hash": string,"view_count"?: number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"last_viewed_at"?: string | null,"organization_id"?: string,"quote_id"?: string,"revoked_at"?: string | null,"token_ciphertext"?: string | null,"token_hash"?: string,"view_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_public_links_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_public_links_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    }
                  ]
                },"quote_responses": {
                  Row: {
                    "action": Database["public"]['Enums']["response_action"],"created_at": string,"id": string,"ip_hash": string | null,"message": string | null,"organization_id": string,"quote_id": string,"respondent_name": string | null,"user_agent": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": Database["public"]['Enums']["response_action"],"created_at"?: string,"id"?: string,"ip_hash"?: string | null,"message"?: string | null,"organization_id": string,"quote_id": string,"respondent_name"?: string | null,"user_agent"?: string | null,"version": number
                  }
                  Update: {
                    "action"?: Database["public"]['Enums']["response_action"],"created_at"?: string,"id"?: string,"ip_hash"?: string | null,"message"?: string | null,"organization_id"?: string,"quote_id"?: string,"respondent_name"?: string | null,"user_agent"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_responses_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_responses_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    }
                  ]
                },"quote_versions": {
                  Row: {
                    "created_at": string,"id": string,"organization_id": string,"quote_id": string,"reason": string,"snapshot": NonNullable<Json>,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"organization_id": string,"quote_id": string,"reason"?: string,"snapshot": NonNullable<Json>,"version": number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"organization_id"?: string,"quote_id"?: string,"reason"?: string,"snapshot"?: NonNullable<Json>,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_versions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quote_versions_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    }
                  ]
                },"quotes": {
                  Row: {
                    "ai_generated": boolean,"approved_at": string | null,"client_id": string | null,"client_snapshot": NonNullable<Json>,"code": string,"commercial_terms": string | null,"created_at": string,"created_by": string | null,"description": string | null,"discount_cents": number,"discount_type": Database["public"]['Enums']["adjustment_type"] | null,"discount_value": number,"execution_time": string | null,"id": string,"issue_date": string,"notes": string | null,"number": number,"organization_id": string,"payment_terms": string | null,"responded_at": string | null,"sent_at": string | null,"status": Database["public"]['Enums']["quote_status"],"subtotal_cents": number,"surcharge_cents": number,"surcharge_type": Database["public"]['Enums']["adjustment_type"] | null,"surcharge_value": number,"title": string,"total_cents": number,"updated_at": string,"valid_until": string | null,"version": number,"viewed_at": string | null,"warranty": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_generated"?: boolean,"approved_at"?: string | null,"client_id"?: string | null,"client_snapshot"?: NonNullable<Json>,"code": string,"commercial_terms"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"discount_cents"?: number,"discount_type"?: Database["public"]['Enums']["adjustment_type"] | null,"discount_value"?: number,"execution_time"?: string | null,"id"?: string,"issue_date"?: string,"notes"?: string | null,"number": number,"organization_id": string,"payment_terms"?: string | null,"responded_at"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["quote_status"],"subtotal_cents"?: number,"surcharge_cents"?: number,"surcharge_type"?: Database["public"]['Enums']["adjustment_type"] | null,"surcharge_value"?: number,"title": string,"total_cents"?: number,"updated_at"?: string,"valid_until"?: string | null,"version"?: number,"viewed_at"?: string | null,"warranty"?: string | null
                  }
                  Update: {
                    "ai_generated"?: boolean,"approved_at"?: string | null,"client_id"?: string | null,"client_snapshot"?: NonNullable<Json>,"code"?: string,"commercial_terms"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"discount_cents"?: number,"discount_type"?: Database["public"]['Enums']["adjustment_type"] | null,"discount_value"?: number,"execution_time"?: string | null,"id"?: string,"issue_date"?: string,"notes"?: string | null,"number"?: number,"organization_id"?: string,"payment_terms"?: string | null,"responded_at"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["quote_status"],"subtotal_cents"?: number,"surcharge_cents"?: number,"surcharge_type"?: Database["public"]['Enums']["adjustment_type"] | null,"surcharge_value"?: number,"title"?: string,"total_cents"?: number,"updated_at"?: string,"valid_until"?: string | null,"version"?: number,"viewed_at"?: string | null,"warranty"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotes_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "count": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "count"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "count"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "asaas_customer_id": string,"asaas_subscription_id": string | null,"billing_document": string | null,"billing_email": string | null,"billing_name": string | null,"canceled_at": string | null,"created_at": string,"current_period_end": string | null,"grace_until": string | null,"id": string,"last_invoice_url": string | null,"organization_id": string,"paid_plan_id": string | null,"plan_id": string,"price_cents": number,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asaas_customer_id": string,"asaas_subscription_id"?: string | null,"billing_document"?: string | null,"billing_email"?: string | null,"billing_name"?: string | null,"canceled_at"?: string | null,"created_at"?: string,"current_period_end"?: string | null,"grace_until"?: string | null,"id"?: string,"last_invoice_url"?: string | null,"organization_id": string,"paid_plan_id"?: string | null,"plan_id": string,"price_cents": number,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "asaas_customer_id"?: string,"asaas_subscription_id"?: string | null,"billing_document"?: string | null,"billing_email"?: string | null,"billing_name"?: string | null,"canceled_at"?: string | null,"created_at"?: string,"current_period_end"?: string | null,"grace_until"?: string | null,"id"?: string,"last_invoice_url"?: string | null,"organization_id"?: string,"paid_plan_id"?: string | null,"plan_id"?: string,"price_cents"?: number,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_paid_plan_id_fkey"
      columns: ["paid_plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    }
                  ]
                },"usage_counters": {
                  Row: {
                    "ai_requests": number,"organization_id": string,"period": string,"quotes_created": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_requests"?: number,"organization_id": string,"period": string,"quotes_created"?: number
                  }
                  Update: {
                    "ai_requests"?: number,"organization_id"?: string,"period"?: string,"quotes_created"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "usage_counters_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_token_hash": string }; Returns: string
                           },
"apply_billing_downgrades":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"apply_billing_state":
{ Args: { "p_effective_plan": string,"p_grace_until": string,"p_invoice_url": string,"p_notify": string,"p_paid_plan": string,"p_period_end": string,"p_status": string,"p_subscription_id": string }; Returns: undefined
                           },
"check_rate_limit":
{ Args: { "p_bucket": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"consume_ai_request":
{ Args: { "p_org": string }; Returns: Json
                           },
"create_invitation":
{ Args: { "p_email": string,"p_role": Database["public"]['Enums']["member_role"],"p_token_hash": string }; Returns: string
                           },
"create_organization":
{ Args: { "p_name": string,"p_trade_name"?: string }; Returns: string
                           },
"create_public_link":
{ Args: { "p_quote_id": string,"p_token_ciphertext": string,"p_token_hash": string }; Returns: undefined
                           },
"create_quote_revision":
{ Args: { "p_quote_id": string }; Returns: number
                           },
"current_period":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"dashboard_metrics":
{ Args: { "p_from": string,"p_org": string,"p_to": string }; Returns: Json
                           },
"duplicate_quote":
{ Args: { "p_quote_id": string }; Returns: string
                           },
"expire_org_quotes":
{ Args: { "p_org": string }; Returns: number
                           },
"expire_overdue_quotes":
{ Args: { "p_quote_id"?: string }; Returns: number
                           },
"get_invitation":
{ Args: { "p_token_hash": string }; Returns: Json
                           },
"get_public_quote":
{ Args: { "p_token": string }; Returns: Json
                           },
"has_org_role":
{ Args: { "p_org": string,"p_roles": (Database["public"]['Enums']["member_role"])[] }; Returns: boolean
                           },
"hash_token":
{ Args: { "p_token": string }; Returns: string
                           },
"hit_rate_limit":
{ Args: { "p_key": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"is_org_member":
{ Args: { "p_org": string }; Returns: boolean
                           },
"mark_public_quote_viewed":
{ Args: { "p_token": string }; Returns: undefined
                           },
"my_membership":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,
"organization_id": string,
"role": Database["public"]['Enums']["member_role"],
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "memberships"
        isOneToOne: true
        isSetofReturn: false
      } },
"plan_limit":
{ Args: { "p_key": string,"p_org": string }; Returns: number
                           },
"quote_snapshot":
{ Args: { "p_quote_id": string }; Returns: Json
                           },
"remove_member":
{ Args: { "p_user": string }; Returns: undefined
                           },
"resolve_public_link":
{ Args: { "p_token": string }; Returns: {
              "created_at": string,
"created_by": string | null,
"id": string,
"last_viewed_at": string | null,
"organization_id": string,
"quote_id": string,
"revoked_at": string | null,
"token_ciphertext": string | null,
"token_hash": string,
"view_count": number
            }
                          SetofOptions: {
        from: "*"
        to: "quote_public_links"
        isOneToOne: true
        isSetofReturn: false
      } },
"refund_ai_request":
{ Args: { "p_org": string }; Returns: undefined
                           },
"respond_public_quote":
{ Args: { "p_action": Database["public"]['Enums']["response_action"],"p_ip_hash"?: string,"p_message": string,"p_name": string,"p_token": string,"p_user_agent"?: string,"p_version": number }; Returns: Json
                           },
"revoke_invitation":
{ Args: { "p_id": string }; Returns: undefined
                           },
"revoke_public_links":
{ Args: { "p_quote_id": string }; Returns: undefined
                           },
"save_quote":
{ Args: { "p_data": Json,"p_items": Json,"p_org": string,"p_quote_id": string }; Returns: string
                           },
"set_quote_status":
{ Args: { "p_quote_id": string,"p_status": Database["public"]['Enums']["quote_status"] }; Returns: undefined
                           },
"team_members":
{ Args: Record<PropertyKey, never>; Returns: {
              "email": string,"full_name": string,"joined_at": string,"role": Database["public"]['Enums']["member_role"],"user_id": string
            }[]
                           },
"team_seats_used":
{ Args: { "p_org": string }; Returns: number
                           },
"today_sp":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"update_member_role":
{ Args: { "p_role": Database["public"]['Enums']["member_role"],"p_user": string }; Returns: undefined
                           }
          }
          Enums: {
            "actor_type": "user"|"client"|"system","adjustment_type": "percent"|"amount","item_kind": "product"|"service","member_role": "owner"|"admin"|"member","quote_status": "draft"|"sent"|"viewed"|"awaiting_response"|"approved"|"rejected"|"changes_requested"|"expired","response_action": "approved"|"rejected"|"changes_requested"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "actor_type": ["user", "client", "system"],"adjustment_type": ["percent", "amount"],"item_kind": ["product", "service"],"member_role": ["owner", "admin", "member"],"quote_status": ["draft", "sent", "viewed", "awaiting_response", "approved", "rejected", "changes_requested", "expired"],"response_action": ["approved", "rejected", "changes_requested"]
          }
        }
} as const

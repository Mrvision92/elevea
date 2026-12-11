
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "app_settings": {
                  Row: {
                    "birthday_gift_credits": number,"course_minutes": number,"credit_packs": NonNullable<Json>,"credit_price_cents": number,"gift_card_packs": NonNullable<Json>,"group_size": number,"id": boolean,"join_after_minutes": number,"join_before_minutes": number,"referral_min_credits": number,"referral_reward_credits": number,"request_deadline_hours": number,"slot_horizon_days": number,"slots_synced_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "birthday_gift_credits"?: number,"course_minutes"?: number,"credit_packs"?: NonNullable<Json>,"credit_price_cents"?: number,"gift_card_packs"?: NonNullable<Json>,"group_size"?: number,"id"?: boolean,"join_after_minutes"?: number,"join_before_minutes"?: number,"referral_min_credits"?: number,"referral_reward_credits"?: number,"request_deadline_hours"?: number,"slot_horizon_days"?: number,"slots_synced_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "birthday_gift_credits"?: number,"course_minutes"?: number,"credit_packs"?: NonNullable<Json>,"credit_price_cents"?: number,"gift_card_packs"?: NonNullable<Json>,"group_size"?: number,"id"?: boolean,"join_after_minutes"?: number,"join_before_minutes"?: number,"referral_min_credits"?: number,"referral_reward_credits"?: number,"request_deadline_hours"?: number,"slot_horizon_days"?: number,"slots_synced_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"attendance": {
                  Row: {
                    "child_id": string,"course_id": string,"id": string,"joined_at": string | null,"marked_by": string | null,"status": Database["public"]['Enums']["attendance_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"course_id": string,"id"?: string,"joined_at"?: string | null,"marked_by"?: string | null,"status"?: Database["public"]['Enums']["attendance_status"],"updated_at"?: string
                  }
                  Update: {
                    "child_id"?: string,"course_id"?: string,"id"?: string,"joined_at"?: string | null,"marked_by"?: string | null,"status"?: Database["public"]['Enums']["attendance_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "children"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "public_courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_marked_by_fkey"
      columns: ["marked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"data": NonNullable<Json>,"entity": string,"entity_id": string | null,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"entity": string,"entity_id"?: string | null,"id"?: never
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"entity"?: string,"entity_id"?: string | null,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"birthday_gifts": {
                  Row: {
                    "child_id": string,"created_at": string,"credits": number,"guardian_id": string,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"created_at"?: string,"credits": number,"guardian_id": string,"year": number
                  }
                  Update: {
                    "child_id"?: string,"created_at"?: string,"credits"?: number,"guardian_id"?: string,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "birthday_gifts_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "children"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "birthday_gifts_guardian_id_fkey"
      columns: ["guardian_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"board_items": {
                  Row: {
                    "author_id": string | null,"author_label": string | null,"course_id": string,"created_at": string,"data": NonNullable<Json>,"deleted_at": string | null,"id": string,"kind": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"author_label"?: string | null,"course_id": string,"created_at"?: string,"data": NonNullable<Json>,"deleted_at"?: string | null,"id"?: string,"kind": string
                  }
                  Update: {
                    "author_id"?: string | null,"author_label"?: string | null,"course_id"?: string,"created_at"?: string,"data"?: NonNullable<Json>,"deleted_at"?: string | null,"id"?: string,"kind"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "board_items_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "board_items_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "board_items_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "public_courses"
      referencedColumns: ["id"]
    }
                  ]
                },"board_state": {
                  Row: {
                    "controller_child_id": string | null,"course_id": string,"rev": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "controller_child_id"?: string | null,"course_id": string,"rev"?: number,"updated_at"?: string
                  }
                  Update: {
                    "controller_child_id"?: string | null,"course_id"?: string,"rev"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "board_state_controller_child_id_fkey"
      columns: ["controller_child_id"]
isOneToOne: false
      referencedRelation: "children"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "board_state_course_id_fkey"
      columns: ["course_id"]
isOneToOne: true
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "board_state_course_id_fkey"
      columns: ["course_id"]
isOneToOne: true
      referencedRelation: "public_courses"
      referencedColumns: ["id"]
    }
                  ]
                },"children": {
                  Row: {
                    "archived_at": string | null,"birth_day": number | null,"birth_month": number | null,"birthday_set_at": string | null,"community": string,"created_at": string,"first_name": string,"guardian_id": string,"id": string,"level_id": string,"region_id": string | null,"student_user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"birth_day"?: number | null,"birth_month"?: number | null,"birthday_set_at"?: string | null,"community"?: string,"created_at"?: string,"first_name": string,"guardian_id": string,"id"?: string,"level_id": string,"region_id"?: string | null,"student_user_id"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"birth_day"?: number | null,"birth_month"?: number | null,"birthday_set_at"?: string | null,"community"?: string,"created_at"?: string,"first_name"?: string,"guardian_id"?: string,"id"?: string,"level_id"?: string,"region_id"?: string | null,"student_user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "children_guardian_id_fkey"
      columns: ["guardian_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "children_level_id_fkey"
      columns: ["level_id"]
isOneToOne: false
      referencedRelation: "levels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "children_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "children_student_user_id_fkey"
      columns: ["student_user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"course_reports": {
                  Row: {
                    "acquired": string,"child_id": string,"course_id": string,"created_at": string,"homework": string,"id": string,"published_at": string | null,"status": Database["public"]['Enums']["report_status"],"teacher_id": string,"to_review": string,"topic": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acquired"?: string,"child_id": string,"course_id": string,"created_at"?: string,"homework"?: string,"id"?: string,"published_at"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"teacher_id": string,"to_review"?: string,"topic"?: string,"updated_at"?: string
                  }
                  Update: {
                    "acquired"?: string,"child_id"?: string,"course_id"?: string,"created_at"?: string,"homework"?: string,"id"?: string,"published_at"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"teacher_id"?: string,"to_review"?: string,"topic"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "course_reports_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "children"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "course_reports_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "course_reports_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "public_courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "course_reports_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "course_reports_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_public"
      referencedColumns: ["id"]
    }
                  ]
                },"course_requests": {
                  Row: {
                    "child_id": string,"course_id": string,"created_at": string,"credits": number,"decided_at": string | null,"decided_by": string | null,"ends_at": string,"guardian_id": string,"id": string,"note": string | null,"reason": string | null,"requested_by": string | null,"starts_at": string,"status": Database["public"]['Enums']["request_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"course_id": string,"created_at"?: string,"credits"?: number,"decided_at"?: string | null,"decided_by"?: string | null,"ends_at": string,"guardian_id": string,"id"?: string,"note"?: string | null,"reason"?: string | null,"requested_by"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["request_status"],"updated_at"?: string
                  }
                  Update: {
                    "child_id"?: string,"course_id"?: string,"created_at"?: string,"credits"?: number,"decided_at"?: string | null,"decided_by"?: string | null,"ends_at"?: string,"guardian_id"?: string,"id"?: string,"note"?: string | null,"reason"?: string | null,"requested_by"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["request_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "course_requests_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "children"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "course_requests_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "course_requests_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "public_courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "course_requests_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "course_requests_guardian_id_fkey"
      columns: ["guardian_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "course_requests_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"courses": {
                  Row: {
                    "cancel_reason": string | null,"cancelled_at": string | null,"capacity": number,"completed_at": string | null,"confirmed_at": string | null,"created_at": string,"deadline_at": string,"ends_at": string,"id": string,"level_id": string | null,"starts_at": string,"status": Database["public"]['Enums']["course_status"],"subject_id": string | null,"teacher_id": string,"teams_set_at": string | null,"teams_url": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"capacity"?: number,"completed_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"deadline_at": string,"ends_at": string,"id"?: string,"level_id"?: string | null,"starts_at": string,"status"?: Database["public"]['Enums']["course_status"],"subject_id"?: string | null,"teacher_id": string,"teams_set_at"?: string | null,"teams_url"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "cancel_reason"?: string | null,"cancelled_at"?: string | null,"capacity"?: number,"completed_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"deadline_at"?: string,"ends_at"?: string,"id"?: string,"level_id"?: string | null,"starts_at"?: string,"status"?: Database["public"]['Enums']["course_status"],"subject_id"?: string | null,"teacher_id"?: string,"teams_set_at"?: string | null,"teams_url"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "courses_level_id_fkey"
      columns: ["level_id"]
isOneToOne: false
      referencedRelation: "levels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "courses_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "courses_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "courses_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_public"
      referencedColumns: ["id"]
    }
                  ]
                },"credit_accounts": {
                  Row: {
                    "available": number,"guardian_id": string,"reserved": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "available"?: number,"guardian_id": string,"reserved"?: number,"updated_at"?: string
                  }
                  Update: {
                    "available"?: number,"guardian_id"?: string,"reserved"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "credit_accounts_guardian_id_fkey"
      columns: ["guardian_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"credit_ledger": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"delta_available": number,"delta_reserved": number,"gift_card_id": string | null,"guardian_id": string,"id": number,"kind": Database["public"]['Enums']["ledger_kind"],"note": string | null,"payment_id": string | null,"refund_id": string | null,"request_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"delta_available": number,"delta_reserved": number,"gift_card_id"?: string | null,"guardian_id": string,"id"?: never,"kind": Database["public"]['Enums']["ledger_kind"],"note"?: string | null,"payment_id"?: string | null,"refund_id"?: string | null,"request_id"?: string | null
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"delta_available"?: number,"delta_reserved"?: number,"gift_card_id"?: string | null,"guardian_id"?: string,"id"?: never,"kind"?: Database["public"]['Enums']["ledger_kind"],"note"?: string | null,"payment_id"?: string | null,"refund_id"?: string | null,"request_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "credit_ledger_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "credit_ledger_gift_card_id_fkey"
      columns: ["gift_card_id"]
isOneToOne: false
      referencedRelation: "gift_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "credit_ledger_guardian_id_fkey"
      columns: ["guardian_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "credit_ledger_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "credit_ledger_refund_id_fkey"
      columns: ["refund_id"]
isOneToOne: false
      referencedRelation: "refunds"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "credit_ledger_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "course_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"data_requests": {
                  Row: {
                    "created_at": string,"handled_at": string | null,"id": string,"kind": string,"note": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"handled_at"?: string | null,"id"?: string,"kind": string,"note"?: string | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"handled_at"?: string | null,"id"?: string,"kind"?: string,"note"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "data_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"email_outbox": {
                  Row: {
                    "attempts": number,"body_text": string,"created_at": string,"dedupe_key": string,"id": string,"last_error": string | null,"link_label": string | null,"link_path": string | null,"sent_at": string | null,"status": string,"subject": string,"to_email": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"body_text": string,"created_at"?: string,"dedupe_key": string,"id"?: string,"last_error"?: string | null,"link_label"?: string | null,"link_path"?: string | null,"sent_at"?: string | null,"status"?: string,"subject": string,"to_email": string
                  }
                  Update: {
                    "attempts"?: number,"body_text"?: string,"created_at"?: string,"dedupe_key"?: string,"id"?: string,"last_error"?: string | null,"link_label"?: string | null,"link_path"?: string | null,"sent_at"?: string | null,"status"?: string,"subject"?: string,"to_email"?: string
                  }
                  Relationships: [
                    
                  ]
                },"gift_cards": {
                  Row: {
                    "activated_at": string | null,"code": string,"created_at": string,"credits": number,"expires_at": string | null,"id": string,"message": string | null,"payment_id": string | null,"purchaser_id": string,"recipient_name": string | null,"redeemed_at": string | null,"redeemed_by": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activated_at"?: string | null,"code": string,"created_at"?: string,"credits": number,"expires_at"?: string | null,"id"?: string,"message"?: string | null,"payment_id"?: string | null,"purchaser_id": string,"recipient_name"?: string | null,"redeemed_at"?: string | null,"redeemed_by"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "activated_at"?: string | null,"code"?: string,"created_at"?: string,"credits"?: number,"expires_at"?: string | null,"id"?: string,"message"?: string | null,"payment_id"?: string | null,"purchaser_id"?: string,"recipient_name"?: string | null,"redeemed_at"?: string | null,"redeemed_by"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "gift_cards_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: true
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gift_cards_purchaser_id_fkey"
      columns: ["purchaser_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gift_cards_redeemed_by_fkey"
      columns: ["redeemed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"incidents": {
                  Row: {
                    "course_id": string | null,"created_at": string,"id": string,"kind": string,"message": string,"reporter_id": string | null,"resolution_note": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": Database["public"]['Enums']["incident_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id"?: string | null,"created_at"?: string,"id"?: string,"kind": string,"message": string,"reporter_id"?: string | null,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["incident_status"]
                  }
                  Update: {
                    "course_id"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"message"?: string,"reporter_id"?: string | null,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["incident_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "incidents_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incidents_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "public_courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incidents_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incidents_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"levels": {
                  Row: {
                    "grade": number,"id": string,"label": string,"label_nl": string,"slug": string,"sort": number,"stage": string
                  }
                  ComputedFields: never
                  Insert: {
                    "grade": number,"id"?: string,"label": string,"label_nl": string,"slug": string,"sort": number,"stage": string
                  }
                  Update: {
                    "grade"?: number,"id"?: string,"label"?: string,"label_nl"?: string,"slug"?: string,"sort"?: number,"stage"?: string
                  }
                  Relationships: [
                    
                  ]
                },"materials": {
                  Row: {
                    "course_id": string,"created_at": string,"id": string,"size_bytes": number | null,"storage_path": string,"title": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"created_at"?: string,"id"?: string,"size_bytes"?: number | null,"storage_path": string,"title": string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "course_id"?: string,"created_at"?: string,"id"?: string,"size_bytes"?: number | null,"storage_path"?: string,"title"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "materials_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "materials_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "public_courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "materials_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"dedupe_key": string,"id": string,"kind": string,"link_path": string | null,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"dedupe_key": string,"id"?: string,"kind": string,"link_path"?: string | null,"read_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"dedupe_key"?: string,"id"?: string,"kind"?: string,"link_path"?: string | null,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"orientation_requests": {
                  Row: {
                    "community": string | null,"created_at": string,"email": string,"handled_by": string | null,"id": string,"level_id": string | null,"message": string,"name": string,"note": string | null,"status": Database["public"]['Enums']["orientation_status"],"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "community"?: string | null,"created_at"?: string,"email": string,"handled_by"?: string | null,"id"?: string,"level_id"?: string | null,"message": string,"name": string,"note"?: string | null,"status"?: Database["public"]['Enums']["orientation_status"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "community"?: string | null,"created_at"?: string,"email"?: string,"handled_by"?: string | null,"id"?: string,"level_id"?: string | null,"message"?: string,"name"?: string,"note"?: string | null,"status"?: Database["public"]['Enums']["orientation_status"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "orientation_requests_handled_by_fkey"
      columns: ["handled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orientation_requests_level_id_fkey"
      columns: ["level_id"]
isOneToOne: false
      referencedRelation: "levels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orientation_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_events": {
                  Row: {
                    "id": string,"outcome": string | null,"processed_at": string | null,"received_at": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"outcome"?: string | null,"processed_at"?: string | null,"received_at"?: string,"type": string
                  }
                  Update: {
                    "id"?: string,"outcome"?: string | null,"processed_at"?: string | null,"received_at"?: string,"type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payment_items": {
                  Row: {
                    "payment_id": string,"price_cents": number,"product_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "payment_id": string,"price_cents": number,"product_id": string
                  }
                  Update: {
                    "payment_id"?: string,"price_cents"?: number,"product_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_items_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payment_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount_cents": number,"created_at": string,"credits": number,"currency": string,"failure_reason": string | null,"guardian_id": string,"id": string,"kind": string,"method": string | null,"paid_at": string | null,"provider": string,"provider_payment_id": string | null,"provider_session_id": string | null,"refunded_credits": number,"status": Database["public"]['Enums']["payment_status"],"unit_price_cents": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"credits": number,"currency"?: string,"failure_reason"?: string | null,"guardian_id": string,"id"?: string,"kind"?: string,"method"?: string | null,"paid_at"?: string | null,"provider": string,"provider_payment_id"?: string | null,"provider_session_id"?: string | null,"refunded_credits"?: number,"status"?: Database["public"]['Enums']["payment_status"],"unit_price_cents": number,"updated_at"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"credits"?: number,"currency"?: string,"failure_reason"?: string | null,"guardian_id"?: string,"id"?: string,"kind"?: string,"method"?: string | null,"paid_at"?: string | null,"provider"?: string,"provider_payment_id"?: string | null,"provider_session_id"?: string | null,"refunded_credits"?: number,"status"?: Database["public"]['Enums']["payment_status"],"unit_price_cents"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_guardian_id_fkey"
      columns: ["guardian_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"product_access": {
                  Row: {
                    "granted_at": string,"guardian_id": string,"id": string,"payment_id": string | null,"product_id": string,"revoked_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "granted_at"?: string,"guardian_id": string,"id"?: string,"payment_id"?: string | null,"product_id": string,"revoked_at"?: string | null
                  }
                  Update: {
                    "granted_at"?: string,"guardian_id"?: string,"id"?: string,"payment_id"?: string | null,"product_id"?: string,"revoked_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_access_guardian_id_fkey"
      columns: ["guardian_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_access_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: true
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_access_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "audience": string | null,"contents": (string)[],"cover_path": string | null,"created_at": string,"created_by": string | null,"description": string,"duration_seconds": number | null,"file_path": string | null,"file_size": number | null,"id": string,"kind": string,"pages": number | null,"price_cents": number,"published": boolean,"published_at": string | null,"slug": string,"summary": string,"title": string,"tone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: string | null,"contents"?: (string)[],"cover_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string,"duration_seconds"?: number | null,"file_path"?: string | null,"file_size"?: number | null,"id"?: string,"kind": string,"pages"?: number | null,"price_cents": number,"published"?: boolean,"published_at"?: string | null,"slug": string,"summary": string,"title": string,"tone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "audience"?: string | null,"contents"?: (string)[],"cover_path"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string,"duration_seconds"?: number | null,"file_path"?: string | null,"file_size"?: number | null,"id"?: string,"kind"?: string,"pages"?: number | null,"price_cents"?: number,"published"?: boolean,"published_at"?: string | null,"slug"?: string,"summary"?: string,"title"?: string,"tone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string | null,"first_name": string,"id": string,"last_name": string,"locale": string,"phone": string | null,"referral_code": string | null,"role": Database["public"]['Enums']["user_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"first_name"?: string,"id": string,"last_name"?: string,"locale"?: string,"phone"?: string | null,"referral_code"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"first_name"?: string,"id"?: string,"last_name"?: string,"locale"?: string,"phone"?: string | null,"referral_code"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"referrals": {
                  Row: {
                    "created_at": string,"referred_id": string,"referrer_id": string,"reward_payment_id": string | null,"rewarded_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"referred_id": string,"referrer_id": string,"reward_payment_id"?: string | null,"rewarded_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"referred_id"?: string,"referrer_id"?: string,"reward_payment_id"?: string | null,"rewarded_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "referrals_referred_id_fkey"
      columns: ["referred_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "referrals_referrer_id_fkey"
      columns: ["referrer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "referrals_reward_payment_id_fkey"
      columns: ["reward_payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    }
                  ]
                },"refunds": {
                  Row: {
                    "amount_cents": number,"created_at": string,"credits": number,"failure_reason": string | null,"id": string,"idempotency_key": string,"payment_id": string,"provider_refund_id": string | null,"reason": string,"requested_by": string | null,"status": Database["public"]['Enums']["refund_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"credits": number,"failure_reason"?: string | null,"id"?: string,"idempotency_key": string,"payment_id": string,"provider_refund_id"?: string | null,"reason": string,"requested_by"?: string | null,"status"?: Database["public"]['Enums']["refund_status"],"updated_at"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"credits"?: number,"failure_reason"?: string | null,"id"?: string,"idempotency_key"?: string,"payment_id"?: string,"provider_refund_id"?: string | null,"reason"?: string,"requested_by"?: string | null,"status"?: Database["public"]['Enums']["refund_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "refunds_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_requested_by_fkey"
      columns: ["requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"regions": {
                  Row: {
                    "id": string,"name": string,"name_nl": string,"slug": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string,"name_nl": string,"slug": string,"sort": number
                  }
                  Update: {
                    "id"?: string,"name"?: string,"name_nl"?: string,"slug"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"reviews": {
                  Row: {
                    "author_id": string | null,"author_label": string,"comment": string,"created_at": string,"id": string,"is_visible": boolean,"moderated_at": string | null,"moderated_by": string | null,"rating": number,"request_id": string,"teacher_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"author_label": string,"comment"?: string,"created_at"?: string,"id"?: string,"is_visible"?: boolean,"moderated_at"?: string | null,"moderated_by"?: string | null,"rating": number,"request_id": string,"teacher_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"author_label"?: string,"comment"?: string,"created_at"?: string,"id"?: string,"is_visible"?: boolean,"moderated_at"?: string | null,"moderated_by"?: string | null,"rating"?: number,"request_id"?: string,"teacher_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_moderated_by_fkey"
      columns: ["moderated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_request_id_fkey"
      columns: ["request_id"]
isOneToOne: true
      referencedRelation: "course_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "reviews_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_public"
      referencedColumns: ["id"]
    }
                  ]
                },"student_invitations": {
                  Row: {
                    "child_id": string,"created_at": string,"created_by": string,"expires_at": string,"id": string,"revoked_at": string | null,"token_hash": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"created_at"?: string,"created_by": string,"expires_at": string,"id"?: string,"revoked_at"?: string | null,"token_hash": string,"used_at"?: string | null
                  }
                  Update: {
                    "child_id"?: string,"created_at"?: string,"created_by"?: string,"expires_at"?: string,"id"?: string,"revoked_at"?: string | null,"token_hash"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_invitations_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "children"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_invitations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"subjects": {
                  Row: {
                    "community": string,"family": string | null,"id": string,"is_open": boolean,"name": string,"name_fr": string,"slug": string,"sort": number,"stage": string
                  }
                  ComputedFields: never
                  Insert: {
                    "community": string,"family"?: string | null,"id"?: string,"is_open"?: boolean,"name": string,"name_fr": string,"slug": string,"sort"?: number,"stage": string
                  }
                  Update: {
                    "community"?: string,"family"?: string | null,"id"?: string,"is_open"?: boolean,"name"?: string,"name_fr"?: string,"slug"?: string,"sort"?: number,"stage"?: string
                  }
                  Relationships: [
                    
                  ]
                },"teacher_absences": {
                  Row: {
                    "created_at": string,"ends_on": string,"id": string,"note": string | null,"starts_on": string,"teacher_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ends_on": string,"id"?: string,"note"?: string | null,"starts_on": string,"teacher_id": string
                  }
                  Update: {
                    "created_at"?: string,"ends_on"?: string,"id"?: string,"note"?: string | null,"starts_on"?: string,"teacher_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_absences_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "teacher_absences_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_public"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_availability": {
                  Row: {
                    "created_at": string,"end_time": string,"id": string,"start_time": string,"teacher_id": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"end_time": string,"id"?: string,"start_time": string,"teacher_id": string,"weekday": number
                  }
                  Update: {
                    "created_at"?: string,"end_time"?: string,"id"?: string,"start_time"?: string,"teacher_id"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_availability_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "teacher_availability_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_public"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_documents": {
                  Row: {
                    "created_at": string,"id": string,"kind": string,"label": string,"mime": string | null,"review_note": string | null,"size_bytes": number | null,"status": Database["public"]['Enums']["document_status"],"storage_path": string,"teacher_id": string,"valid_until": string | null,"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": string,"label": string,"mime"?: string | null,"review_note"?: string | null,"size_bytes"?: number | null,"status"?: Database["public"]['Enums']["document_status"],"storage_path": string,"teacher_id": string,"valid_until"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: string,"label"?: string,"mime"?: string | null,"review_note"?: string | null,"size_bytes"?: number | null,"status"?: Database["public"]['Enums']["document_status"],"storage_path"?: string,"teacher_id"?: string,"valid_until"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_documents_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "teacher_documents_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_public"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_documents_verified_by_fkey"
      columns: ["verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_profiles": {
                  Row: {
                    "approach": string,"approved_at": string | null,"bio": string,"certification_issuer": string,"certification_title": string,"certification_verified": boolean,"certification_year": number | null,"city": string | null,"display_name": string,"experience": string,"experience_years": number | null,"headline": string,"level_ids": (string)[],"method_example": NonNullable<Json>,"portrait_alt": string | null,"portrait_path": string | null,"region_id": string | null,"review_note": string | null,"slug": string | null,"status": Database["public"]['Enums']["teacher_status"],"subject_ids": (string)[],"submitted_at": string | null,"suspended_at": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approach"?: string,"approved_at"?: string | null,"bio"?: string,"certification_issuer"?: string,"certification_title"?: string,"certification_verified"?: boolean,"certification_year"?: number | null,"city"?: string | null,"display_name"?: string,"experience"?: string,"experience_years"?: number | null,"headline"?: string,"level_ids"?: (string)[],"method_example"?: NonNullable<Json>,"portrait_alt"?: string | null,"portrait_path"?: string | null,"region_id"?: string | null,"review_note"?: string | null,"slug"?: string | null,"status"?: Database["public"]['Enums']["teacher_status"],"subject_ids"?: (string)[],"submitted_at"?: string | null,"suspended_at"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "approach"?: string,"approved_at"?: string | null,"bio"?: string,"certification_issuer"?: string,"certification_title"?: string,"certification_verified"?: boolean,"certification_year"?: number | null,"city"?: string | null,"display_name"?: string,"experience"?: string,"experience_years"?: number | null,"headline"?: string,"level_ids"?: (string)[],"method_example"?: NonNullable<Json>,"portrait_alt"?: string | null,"portrait_path"?: string | null,"region_id"?: string | null,"review_note"?: string | null,"slug"?: string | null,"status"?: Database["public"]['Enums']["teacher_status"],"subject_ids"?: (string)[],"submitted_at"?: string | null,"suspended_at"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_profiles_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "public_courses": {
                  Row: {
                    "accepted_count": number | null,"capacity": number,"deadline_at": string,"ends_at": string,"id": string,"level_id": string | null,"pending_count": number | null,"requestable": boolean | null,"starts_at": string,"status": Database["public"]['Enums']["course_status"],"subject_id": string | null,"teacher_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "courses_level_id_fkey"
      columns: ["level_id"]
isOneToOne: false
      referencedRelation: "levels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "courses_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "courses_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "courses_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_public"
      referencedColumns: ["id"]
    }
                  ]
                },"public_reviews": {
                  Row: {
                    "author_label": string,"comment": string,"created_at": string,"id": string,"rating": number,"teacher_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "reviews_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "reviews_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teacher_public"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_public": {
                  Row: {
                    "approach": string,"approved_at": string | null,"bio": string,"certification_issuer": string | null,"certification_title": string | null,"certification_verified": boolean,"certification_year": number | null,"city": string | null,"courses_given": number | null,"display_name": string,"experience": string,"experience_years": number | null,"headline": string,"id": string,"level_ids": (string)[],"method_example": NonNullable<Json>,"portrait_alt": string | null,"portrait_path": string | null,"rating_avg": number | null,"region_id": string | null,"review_count": number | null,"slug": string | null,"subject_ids": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                           "approach"?: string | null,"approved_at"?: string | null,"bio"?: string | null,"certification_issuer"?: never,"certification_title"?: never,"certification_verified"?: boolean | null,"certification_year"?: never,"city"?: string | null,"courses_given"?: never,"display_name"?: string | null,"experience"?: string | null,"experience_years"?: number | null,"headline"?: string | null,"id"?: string | null,"level_ids"?: (string)[] | null,"method_example"?: Json | null,"portrait_alt"?: string | null,"portrait_path"?: string | null,"rating_avg"?: never,"region_id"?: string | null,"review_count"?: never,"slug"?: string | null,"subject_ids"?: (string)[] | null
                         }
                        Update: {
                           "approach"?: string | null,"approved_at"?: string | null,"bio"?: string | null,"certification_issuer"?: never,"certification_title"?: never,"certification_verified"?: boolean | null,"certification_year"?: never,"city"?: string | null,"courses_given"?: never,"display_name"?: string | null,"experience"?: string | null,"experience_years"?: number | null,"headline"?: string | null,"id"?: string | null,"level_ids"?: (string)[] | null,"method_example"?: Json | null,"portrait_alt"?: string | null,"portrait_path"?: string | null,"rating_avg"?: never,"region_id"?: string | null,"review_count"?: never,"slug"?: string | null,"subject_ids"?: (string)[] | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "teacher_profiles_region_id_fkey"
      columns: ["region_id"]
isOneToOne: false
      referencedRelation: "regions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_profiles_user_id_fkey"
      columns: ["id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "_audit":
{ Args: { "p_action": string,"p_actor": string,"p_data"?: Json,"p_entity": string,"p_entity_id": string }; Returns: undefined
                           },
"_cancel_course":
{ Args: { "p_actor": string,"p_course": string,"p_reason": string,"p_request_status": Database["public"]['Enums']["request_status"] }; Returns: boolean
                           },
"_course_credits":
{ Args: { "p_ends": string,"p_starts": string }; Returns: number
                           },
"_course_label":
{ Args: { "p_course": string }; Returns: string
                           },
"_credits_back_fr":
{ Args: { "p_n": number }; Returns: string
                           },
"_credits_back_student_fr":
{ Args: { "p_n": number }; Returns: string
                           },
"_credits_fr":
{ Args: { "p_n": number }; Returns: string
                           },
"_fr_datetime":
{ Args: { "p_ts": string }; Returns: string
                           },
"_grant_product":
{ Args: { "p_payment": string }; Returns: undefined
                           },
"_ledger":
{ Args: { "p_actor": string,"p_delta_available": number,"p_delta_reserved": number,"p_guardian": string,"p_kind": Database["public"]['Enums']["ledger_kind"],"p_note": string,"p_payment": string,"p_refund": string,"p_request": string }; Returns: boolean
                           },
"_lock_accounts":
{ Args: { "p_guardians": (string)[] }; Returns: undefined
                           },
"_new_gift_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"_new_referral_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"_normalize_gift_code":
{ Args: { "p_code": string }; Returns: string
                           },
"_notify":
{ Args: { "p_body": string,"p_dedupe": string,"p_email"?: boolean,"p_kind": string,"p_link": string,"p_title": string,"p_user": string }; Returns: undefined
                           },
"_notify_admins":
{ Args: { "p_body": string,"p_dedupe": string,"p_kind": string,"p_link": string,"p_title": string }; Returns: undefined
                           },
"_notify_family":
{ Args: { "p_child": string,"p_dedupe": string,"p_email"?: boolean,"p_kind": string,"p_parent_body": string,"p_parent_title": string,"p_student_body": string,"p_student_title": string }; Returns: undefined
                           },
"_payment_products":
{ Args: { "p_payment": string }; Returns: Json
                           },
"_payment_titles":
{ Args: { "p_payment": string }; Returns: string
                           },
"_random_code":
{ Args: { "p_len": number }; Returns: string
                           },
"_reset_course_if_empty":
{ Args: { "p_course": string }; Returns: undefined
                           },
"_reward_referral":
{ Args: { "p_payment": string }; Returns: undefined
                           },
"_validate_course":
{ Args: { "p_actor": string,"p_course": string }; Returns: undefined
                           },
"admin_adjust_credits":
{ Args: { "p_actor": string,"p_delta": number,"p_guardian": string,"p_note": string }; Returns: Json
                           },
"apply_referral_code":
{ Args: { "p_actor": string,"p_code": string }; Returns: Json
                           },
"board_apply":
{ Args: { "p_course": string,"p_op": Json }; Returns: Json
                           },
"board_snapshot":
{ Args: { "p_course": string }; Returns: Json
                           },
"can_access_product":
{ Args: { "p_product": string,"p_user": string }; Returns: boolean
                           },
"can_use_class_topic":
{ Args: { "p_topic": string }; Returns: boolean
                           },
"cancel_course":
{ Args: { "p_actor": string,"p_course": string,"p_reason": string }; Returns: Json
                           },
"cancel_request":
{ Args: { "p_actor": string,"p_request": string }; Returns: Json
                           },
"confirm_credit_purchase":
{ Args: { "p_amount": number,"p_currency": string,"p_method": string,"p_payment": string,"p_provider_payment_id": string }; Returns: Json
                           },
"course_access_role":
{ Args: { "p_course": string,"p_user": string }; Returns: string
                           },
"course_is_open":
{ Args: { "p_course": string }; Returns: boolean
                           },
"course_roster":
{ Args: { "p_course": string }; Returns: {
              "attendance": Database["public"]['Enums']["attendance_status"],"child_id": string,"first_name": string,"joined_at": string,"level_label": string,"note": string,"status": Database["public"]['Enums']["request_status"]
            }[]
                           },
"create_cart_purchase":
{ Args: { "p_actor": string,"p_products": (string)[],"p_provider": string }; Returns: Json
                           },
"create_gift_card_purchase":
{ Args: { "p_actor": string,"p_credits": number,"p_message": string,"p_provider": string,"p_recipient": string }; Returns: Json
                           },
"current_role_name":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["user_role"]
                           },
"decide_request":
{ Args: { "p_accept": boolean,"p_actor": string,"p_reason"?: string,"p_request": string }; Returns: Json
                           },
"expire_due_courses":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_course_join":
{ Args: { "p_course": string }; Returns: Json
                           },
"grant_birthday_credits":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"has_course_request":
{ Args: { "p_course": string }; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_course_teacher":
{ Args: { "p_course": string }; Returns: boolean
                           },
"leave_review":
{ Args: { "p_actor": string,"p_comment": string,"p_rating": number,"p_request": string }; Returns: Json
                           },
"link_student_account":
{ Args: { "p_token_hash": string,"p_user": string }; Returns: Json
                           },
"mark_attendance":
{ Args: { "p_actor": string,"p_child": string,"p_course": string,"p_status": Database["public"]['Enums']["attendance_status"] }; Returns: Json
                           },
"mark_payment_unsuccessful":
{ Args: { "p_payment": string,"p_reason": string,"p_status": Database["public"]['Enums']["payment_status"] }; Returns: Json
                           },
"my_child_ids":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"my_course_role":
{ Args: { "p_course": string }; Returns: string
                           },
"my_guardian_ids":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"record_join":
{ Args: { "p_course": string,"p_user": string }; Returns: undefined
                           },
"redeem_gift_card":
{ Args: { "p_actor": string,"p_code": string }; Returns: Json
                           },
"refund_request_credit":
{ Args: { "p_actor": string,"p_reason": string,"p_request": string }; Returns: Json
                           },
"request_course":
{ Args: { "p_actor": string,"p_child": string,"p_course": string,"p_note"?: string,"p_subject": string }; Returns: Json
                           },
"request_credit_refund":
{ Args: { "p_actor": string,"p_credits": number,"p_idempotency_key": string,"p_payment": string,"p_reason": string }; Returns: Json
                           },
"review_teacher":
{ Args: { "p_actor": string,"p_decision": string,"p_note": string,"p_teacher": string }; Returns: Json
                           },
"run_maintenance":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"save_course_report":
{ Args: { "p_acquired": string,"p_actor": string,"p_child": string,"p_course": string,"p_homework": string,"p_publish": boolean,"p_to_review": string,"p_topic": string }; Returns: Json
                           },
"set_course_teams_url":
{ Args: { "p_actor": string,"p_course": string,"p_url": string }; Returns: Json
                           },
"set_slot_closed":
{ Args: { "p_closed": boolean,"p_course": string,"p_teacher": string }; Returns: Json
                           },
"set_teacher_availability":
{ Args: { "p_teacher": string,"p_windows": Json }; Returns: Json
                           },
"settle_refund":
{ Args: { "p_failure": string,"p_provider_refund_id": string,"p_refund": string,"p_status": Database["public"]['Enums']["refund_status"] }; Returns: Json
                           },
"submit_teacher_application":
{ Args: { "p_teacher": string }; Returns: Json
                           },
"sync_teacher_slots":
{ Args: { "p_teacher": string }; Returns: number
                           },
"teacher_application_missing":
{ Args: { "p_teacher": string }; Returns: (string)[]
                           },
"teaches_child":
{ Args: { "p_child": string }; Returns: boolean
                           },
"verify_teacher_document":
{ Args: { "p_actor": string,"p_document": string,"p_note": string,"p_status": Database["public"]['Enums']["document_status"],"p_valid_until": string }; Returns: Json
                           }
          }
          Enums: {
            "attendance_status": "expected"|"present"|"absent"|"excused","course_status": "open"|"forming"|"confirmed"|"cancelled"|"completed","document_status": "pending"|"verified"|"rejected","incident_status": "open"|"resolved","ledger_kind": "purchase"|"reserve"|"release"|"debit"|"refund_credit"|"refund_money"|"refund_reversal"|"adjust"|"gift_card"|"referral"|"birthday","orientation_status": "new"|"in_progress"|"closed","payment_status": "created"|"pending"|"paid"|"failed"|"expired"|"refunded"|"partially_refunded","refund_status": "pending"|"succeeded"|"failed","report_status": "draft"|"published","request_status": "pending"|"accepted"|"declined"|"cancelled"|"expired","teacher_status": "draft"|"in_review"|"approved"|"changes_requested"|"suspended","user_role": "parent"|"teacher"|"admin"|"student"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "attendance_status": ["expected", "present", "absent", "excused"],"course_status": ["open", "forming", "confirmed", "cancelled", "completed"],"document_status": ["pending", "verified", "rejected"],"incident_status": ["open", "resolved"],"ledger_kind": ["purchase", "reserve", "release", "debit", "refund_credit", "refund_money", "refund_reversal", "adjust", "gift_card", "referral", "birthday"],"orientation_status": ["new", "in_progress", "closed"],"payment_status": ["created", "pending", "paid", "failed", "expired", "refunded", "partially_refunded"],"refund_status": ["pending", "succeeded", "failed"],"report_status": ["draft", "published"],"request_status": ["pending", "accepted", "declined", "cancelled", "expired"],"teacher_status": ["draft", "in_review", "approved", "changes_requested", "suspended"],"user_role": ["parent", "teacher", "admin", "student"]
          }
        }
} as const

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      album_items: {
        Row: {
          album_id: string;
          caption: string | null;
          club_id: string;
          created_at: string;
          height: number | null;
          hidden: boolean;
          hidden_reason: string | null;
          id: string;
          kind: string;
          path: string | null;
          uploaded_by: string | null;
          url: string | null;
          width: number | null;
        };
        ComputedFields: never;
        Insert: {
          album_id: string;
          caption?: string | null;
          club_id: string;
          created_at?: string;
          height?: number | null;
          hidden?: boolean;
          hidden_reason?: string | null;
          id?: string;
          kind: string;
          path?: string | null;
          uploaded_by?: string | null;
          url?: string | null;
          width?: number | null;
        };
        Update: {
          album_id?: string;
          caption?: string | null;
          club_id?: string;
          created_at?: string;
          height?: number | null;
          hidden?: boolean;
          hidden_reason?: string | null;
          id?: string;
          kind?: string;
          path?: string | null;
          uploaded_by?: string | null;
          url?: string | null;
          width?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "album_items_club_id_album_id_fkey";
            columns: ["club_id", "album_id"];
            isOneToOne: false;
            referencedRelation: "photo_albums";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "album_items_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      announcement_polls: {
        Row: {
          announcement_id: string;
          anonymous: boolean;
          closes_at: string | null;
          club_id: string;
          created_at: string;
          multiple: boolean;
          question: string;
        };
        ComputedFields: never;
        Insert: {
          announcement_id: string;
          anonymous?: boolean;
          closes_at?: string | null;
          club_id: string;
          created_at?: string;
          multiple?: boolean;
          question: string;
        };
        Update: {
          announcement_id?: string;
          anonymous?: boolean;
          closes_at?: string | null;
          club_id?: string;
          created_at?: string;
          multiple?: boolean;
          question?: string;
        };
        Relationships: [
          {
            foreignKeyName: "announcement_polls_club_id_announcement_id_fkey";
            columns: ["club_id", "announcement_id"];
            isOneToOne: false;
            referencedRelation: "announcements";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      announcement_reads: {
        Row: {
          announcement_id: string;
          club_id: string;
          read_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          announcement_id: string;
          club_id: string;
          read_at?: string;
          user_id: string;
        };
        Update: {
          announcement_id?: string;
          club_id?: string;
          read_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "announcement_reads_club_id_announcement_id_fkey";
            columns: ["club_id", "announcement_id"];
            isOneToOne: false;
            referencedRelation: "announcements";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "announcement_reads_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      announcement_targets: {
        Row: {
          announcement_id: string;
          club_id: string;
          group_id: string | null;
          id: string;
          kind: Database["public"]["Enums"]["announcement_target_kind"];
          player_id: string | null;
          role_key: string | null;
        };
        ComputedFields: never;
        Insert: {
          announcement_id: string;
          club_id: string;
          group_id?: string | null;
          id?: string;
          kind: Database["public"]["Enums"]["announcement_target_kind"];
          player_id?: string | null;
          role_key?: string | null;
        };
        Update: {
          announcement_id?: string;
          club_id?: string;
          group_id?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["announcement_target_kind"];
          player_id?: string | null;
          role_key?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "announcement_targets_club_id_announcement_id_fkey";
            columns: ["club_id", "announcement_id"];
            isOneToOne: false;
            referencedRelation: "announcements";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "announcement_targets_club_id_group_id_fkey";
            columns: ["club_id", "group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "announcement_targets_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "announcement_targets_role_key_fkey";
            columns: ["role_key"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["key"];
          },
        ];
      };
      announcements: {
        Row: {
          author_id: string | null;
          body: string;
          club_id: string;
          created_at: string;
          id: string;
          pinned: boolean;
          published_at: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body: string;
          club_id: string;
          created_at?: string;
          id?: string;
          pinned?: boolean;
          published_at?: string;
          title: string;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          club_id?: string;
          created_at?: string;
          id?: string;
          pinned?: boolean;
          published_at?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "announcements_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      attendance: {
        Row: {
          club_id: string;
          notes: string | null;
          player_id: string;
          recorded_at: string;
          recorded_by: string | null;
          session_id: string;
          status: Database["public"]["Enums"]["attendance_status"];
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          notes?: string | null;
          player_id: string;
          recorded_at?: string;
          recorded_by?: string | null;
          session_id: string;
          status: Database["public"]["Enums"]["attendance_status"];
        };
        Update: {
          club_id?: string;
          notes?: string | null;
          player_id?: string;
          recorded_at?: string;
          recorded_by?: string | null;
          session_id?: string;
          status?: Database["public"]["Enums"]["attendance_status"];
        };
        Relationships: [
          {
            foreignKeyName: "attendance_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "attendance_club_id_session_id_fkey";
            columns: ["club_id", "session_id"];
            isOneToOne: false;
            referencedRelation: "training_sessions";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "attendance_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          changed_fields: string[] | null;
          club_id: string | null;
          id: number;
          new_data: Json | null;
          occurred_at: string;
          old_data: Json | null;
          record_id: string | null;
          table_name: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          changed_fields?: string[] | null;
          club_id?: string | null;
          id?: never;
          new_data?: Json | null;
          occurred_at?: string;
          old_data?: Json | null;
          record_id?: string | null;
          table_name: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          changed_fields?: string[] | null;
          club_id?: string | null;
          id?: never;
          new_data?: Json | null;
          occurred_at?: string;
          old_data?: Json | null;
          record_id?: string | null;
          table_name?: string;
        };
        Relationships: [];
      };
      booking_settings: {
        Row: {
          cancel_hours: number;
          close_time: string;
          club_id: string;
          days_ahead: number;
          max_active: number;
          max_minutes: number;
          members_can_book: boolean;
          open_time: string;
          slot_minutes: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          cancel_hours?: number;
          close_time?: string;
          club_id: string;
          days_ahead?: number;
          max_active?: number;
          max_minutes?: number;
          members_can_book?: boolean;
          open_time?: string;
          slot_minutes?: number;
          updated_at?: string;
        };
        Update: {
          cancel_hours?: number;
          close_time?: string;
          club_id?: string;
          days_ahead?: number;
          max_active?: number;
          max_minutes?: number;
          members_can_book?: boolean;
          open_time?: string;
          slot_minutes?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "booking_settings_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: true;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      calendar_feeds: {
        Row: {
          club_id: string;
          created_at: string;
          id: string;
          last_used_at: string | null;
          token_hash: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          id?: string;
          last_used_at?: string | null;
          token_hash: string;
          user_id: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          id?: string;
          last_used_at?: string | null;
          token_hash?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "calendar_feeds_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "calendar_feeds_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          active: boolean;
          club_id: string;
          created_at: string;
          id: string;
          max_age: number | null;
          min_age: number | null;
          name: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          club_id: string;
          created_at?: string;
          id?: string;
          max_age?: number | null;
          min_age?: number | null;
          name: string;
          sort?: number;
        };
        Update: {
          active?: boolean;
          club_id?: string;
          created_at?: string;
          id?: string;
          max_age?: number | null;
          min_age?: number | null;
          name?: string;
          sort?: number;
        };
        Relationships: [
          {
            foreignKeyName: "categories_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      charges: {
        Row: {
          amount_cents: number;
          club_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          discount_cents: number;
          discount_reason: string | null;
          due_on: string;
          fee_plan_id: string | null;
          id: string;
          installment: number | null;
          installments: number | null;
          kind: Database["public"]["Enums"]["fee_kind"];
          notes: string | null;
          period: string | null;
          player_id: string;
          status: Database["public"]["Enums"]["charge_status"];
          updated_at: string;
          voided_reason: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          description: string;
          discount_cents?: number;
          discount_reason?: string | null;
          due_on: string;
          fee_plan_id?: string | null;
          id?: string;
          installment?: number | null;
          installments?: number | null;
          kind: Database["public"]["Enums"]["fee_kind"];
          notes?: string | null;
          period?: string | null;
          player_id: string;
          status?: Database["public"]["Enums"]["charge_status"];
          updated_at?: string;
          voided_reason?: string | null;
        };
        Update: {
          amount_cents?: number;
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          discount_cents?: number;
          discount_reason?: string | null;
          due_on?: string;
          fee_plan_id?: string | null;
          id?: string;
          installment?: number | null;
          installments?: number | null;
          kind?: Database["public"]["Enums"]["fee_kind"];
          notes?: string | null;
          period?: string | null;
          player_id?: string;
          status?: Database["public"]["Enums"]["charge_status"];
          updated_at?: string;
          voided_reason?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "charges_club_id_fee_plan_id_fkey";
            columns: ["club_id", "fee_plan_id"];
            isOneToOne: false;
            referencedRelation: "fee_plans";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "charges_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "charges_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      club_branding: {
        Row: {
          address: string | null;
          club_id: string;
          contact_email: string | null;
          contact_phone: string | null;
          cover_path: string | null;
          custom_domain: string | null;
          display_name: string;
          legal_name: string | null;
          logo_path: string | null;
          primary_color: string;
          secondary_color: string;
          updated_at: string;
          website: string | null;
          white_label: boolean;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          club_id: string;
          contact_email?: string | null;
          contact_phone?: string | null;
          cover_path?: string | null;
          custom_domain?: string | null;
          display_name: string;
          legal_name?: string | null;
          logo_path?: string | null;
          primary_color?: string;
          secondary_color?: string;
          updated_at?: string;
          website?: string | null;
          white_label?: boolean;
        };
        Update: {
          address?: string | null;
          club_id?: string;
          contact_email?: string | null;
          contact_phone?: string | null;
          cover_path?: string | null;
          custom_domain?: string | null;
          display_name?: string;
          legal_name?: string | null;
          logo_path?: string | null;
          primary_color?: string;
          secondary_color?: string;
          updated_at?: string;
          website?: string | null;
          white_label?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "club_branding_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: true;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      club_closures: {
        Row: {
          club_id: string;
          created_at: string;
          created_by: string | null;
          ends_on: string;
          id: string;
          reason: string;
          starts_on: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          ends_on: string;
          id?: string;
          reason: string;
          starts_on: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          ends_on?: string;
          id?: string;
          reason?: string;
          starts_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "club_closures_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_closures_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      club_documents: {
        Row: {
          club_id: string;
          created_at: string;
          expires_on: string | null;
          file_path: string;
          id: string;
          issued_on: string | null;
          kind: string;
          member_id: string | null;
          owner: string;
          player_id: string | null;
          title: string;
          uploaded_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          expires_on?: string | null;
          file_path: string;
          id?: string;
          issued_on?: string | null;
          kind: string;
          member_id?: string | null;
          owner: string;
          player_id?: string | null;
          title: string;
          uploaded_by?: string | null;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          expires_on?: string | null;
          file_path?: string;
          id?: string;
          issued_on?: string | null;
          kind?: string;
          member_id?: string | null;
          owner?: string;
          player_id?: string | null;
          title?: string;
          uploaded_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "club_documents_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_documents_club_id_member_id_fkey";
            columns: ["club_id", "member_id"];
            isOneToOne: false;
            referencedRelation: "club_members";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "club_documents_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "club_documents_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      club_institution_links: {
        Row: {
          club_id: string;
          created_at: string;
          institution_id: string;
          linked_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          institution_id: string;
          linked_by?: string | null;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          institution_id?: string;
          linked_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "club_institution_links_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_institution_links_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_institution_links_linked_by_fkey";
            columns: ["linked_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      club_members: {
        Row: {
          club_id: string;
          created_at: string;
          id: string;
          role: string;
          status: Database["public"]["Enums"]["member_status"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          id?: string;
          role: string;
          status?: Database["public"]["Enums"]["member_status"];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          id?: string;
          role?: string;
          status?: Database["public"]["Enums"]["member_status"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "club_members_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_members_role_fkey";
            columns: ["role"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["key"];
          },
          {
            foreignKeyName: "club_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      club_modules: {
        Row: {
          club_id: string;
          enabled: boolean;
          module_key: string;
          source: string;
          updated_at: string;
          valid_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          enabled?: boolean;
          module_key: string;
          source?: string;
          updated_at?: string;
          valid_until?: string | null;
        };
        Update: {
          club_id?: string;
          enabled?: boolean;
          module_key?: string;
          source?: string;
          updated_at?: string;
          valid_until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "club_modules_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_modules_module_key_fkey";
            columns: ["module_key"];
            isOneToOne: false;
            referencedRelation: "modules";
            referencedColumns: ["key"];
          },
        ];
      };
      club_payment_accounts: {
        Row: {
          card_payments: string;
          checked_at: string;
          club_id: string;
          created_at: string;
          stripe_account_id: string;
        };
        ComputedFields: never;
        Insert: {
          card_payments?: string;
          checked_at?: string;
          club_id: string;
          created_at?: string;
          stripe_account_id: string;
        };
        Update: {
          card_payments?: string;
          checked_at?: string;
          club_id?: string;
          created_at?: string;
          stripe_account_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "club_payment_accounts_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: true;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      club_role_permissions: {
        Row: {
          club_id: string;
          created_at: string;
          permission_key: string;
          role_key: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          permission_key: string;
          role_key: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          permission_key?: string;
          role_key?: string;
        };
        Relationships: [
          {
            foreignKeyName: "club_role_permissions_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_role_permissions_permission_key_fkey";
            columns: ["permission_key"];
            isOneToOne: false;
            referencedRelation: "permissions";
            referencedColumns: ["key"];
          },
          {
            foreignKeyName: "club_role_permissions_role_key_fkey";
            columns: ["role_key"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["key"];
          },
        ];
      };
      club_sites: {
        Row: {
          about: string | null;
          about_en: string | null;
          club_id: string;
          english: boolean;
          facebook: string | null;
          founded_year: number | null;
          hero_path: string | null;
          hero_subtitle: string | null;
          hero_title: string | null;
          instagram: string | null;
          published: boolean;
          sections: string[];
          tagline: string | null;
          tiktok: string | null;
          trials_enabled: boolean;
          updated_at: string;
          youtube: string | null;
        };
        ComputedFields: never;
        Insert: {
          about?: string | null;
          about_en?: string | null;
          club_id: string;
          english?: boolean;
          facebook?: string | null;
          founded_year?: number | null;
          hero_path?: string | null;
          hero_subtitle?: string | null;
          hero_title?: string | null;
          instagram?: string | null;
          published?: boolean;
          sections?: string[];
          tagline?: string | null;
          tiktok?: string | null;
          trials_enabled?: boolean;
          updated_at?: string;
          youtube?: string | null;
        };
        Update: {
          about?: string | null;
          about_en?: string | null;
          club_id?: string;
          english?: boolean;
          facebook?: string | null;
          founded_year?: number | null;
          hero_path?: string | null;
          hero_subtitle?: string | null;
          hero_title?: string | null;
          instagram?: string | null;
          published?: boolean;
          sections?: string[];
          tagline?: string | null;
          tiktok?: string | null;
          trials_enabled?: boolean;
          updated_at?: string;
          youtube?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "club_sites_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: true;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      club_subscriptions: {
        Row: {
          billing: string;
          cancel_at: string | null;
          canceled_at: string | null;
          club_id: string;
          current_period_end: string | null;
          current_period_start: string | null;
          plan_key: string;
          signed_up_by: string | null;
          status: Database["public"]["Enums"]["subscription_status"];
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          terms_accepted_at: string | null;
          trial_ends_at: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          billing?: string;
          cancel_at?: string | null;
          canceled_at?: string | null;
          club_id: string;
          current_period_end?: string | null;
          current_period_start?: string | null;
          plan_key: string;
          signed_up_by?: string | null;
          status?: Database["public"]["Enums"]["subscription_status"];
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          terms_accepted_at?: string | null;
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Update: {
          billing?: string;
          cancel_at?: string | null;
          canceled_at?: string | null;
          club_id?: string;
          current_period_end?: string | null;
          current_period_start?: string | null;
          plan_key?: string;
          signed_up_by?: string | null;
          status?: Database["public"]["Enums"]["subscription_status"];
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          terms_accepted_at?: string | null;
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "club_subscriptions_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: true;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "club_subscriptions_plan_key_fkey";
            columns: ["plan_key"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["key"];
          },
          {
            foreignKeyName: "club_subscriptions_signed_up_by_fkey";
            columns: ["signed_up_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      clubs: {
        Row: {
          certificate_months: number;
          created_at: string;
          id: string;
          name: string;
          online_payments_enabled: boolean;
          protection_delegate: string | null;
          protection_email: string | null;
          protection_phone: string | null;
          registration_note: string | null;
          registrations_open: boolean;
          rsvp_close_hours: number;
          slug: string;
          sport: string | null;
          sports: string[];
          status: Database["public"]["Enums"]["club_status"];
          timezone: string;
          training_reminders: boolean;
          updated_at: string;
          yellow_card_cycle: number;
        };
        ComputedFields: never;
        Insert: {
          certificate_months?: number;
          created_at?: string;
          id?: string;
          name: string;
          online_payments_enabled?: boolean;
          protection_delegate?: string | null;
          protection_email?: string | null;
          protection_phone?: string | null;
          registration_note?: string | null;
          registrations_open?: boolean;
          rsvp_close_hours?: number;
          slug: string;
          sport?: string | null;
          sports?: string[];
          status?: Database["public"]["Enums"]["club_status"];
          timezone?: string;
          training_reminders?: boolean;
          updated_at?: string;
          yellow_card_cycle?: number;
        };
        Update: {
          certificate_months?: number;
          created_at?: string;
          id?: string;
          name?: string;
          online_payments_enabled?: boolean;
          protection_delegate?: string | null;
          protection_email?: string | null;
          protection_phone?: string | null;
          registration_note?: string | null;
          registrations_open?: boolean;
          rsvp_close_hours?: number;
          slug?: string;
          sport?: string | null;
          sports?: string[];
          status?: Database["public"]["Enums"]["club_status"];
          timezone?: string;
          training_reminders?: boolean;
          updated_at?: string;
          yellow_card_cycle?: number;
        };
        Relationships: [
          {
            foreignKeyName: "clubs_protection_delegate_fk";
            columns: ["id", "protection_delegate"];
            isOneToOne: false;
            referencedRelation: "club_members";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      coach_hours: {
        Row: {
          club_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          member_id: string;
          minutes: number;
          notes: string | null;
          session_id: string | null;
          worked_on: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          member_id: string;
          minutes: number;
          notes?: string | null;
          session_id?: string | null;
          worked_on: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          member_id?: string;
          minutes?: number;
          notes?: string | null;
          session_id?: string | null;
          worked_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coach_hours_club_id_member_id_fkey";
            columns: ["club_id", "member_id"];
            isOneToOne: false;
            referencedRelation: "club_members";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "coach_hours_club_id_session_id_fkey";
            columns: ["club_id", "session_id"];
            isOneToOne: false;
            referencedRelation: "training_sessions";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "coach_hours_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      coach_profiles: {
        Row: {
          bio: string | null;
          club_id: string;
          member_id: string;
          specialties: string[];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          bio?: string | null;
          club_id: string;
          member_id: string;
          specialties?: string[];
          updated_at?: string;
        };
        Update: {
          bio?: string | null;
          club_id?: string;
          member_id?: string;
          specialties?: string[];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coach_profiles_club_id_member_id_fkey";
            columns: ["club_id", "member_id"];
            isOneToOne: false;
            referencedRelation: "club_members";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      concussions: {
        Row: {
          club_id: string;
          created_at: string;
          created_by: string | null;
          game_id: string | null;
          happened_on: string;
          id: string;
          medical_clearance_on: string | null;
          notes: string | null;
          player_id: string;
          symptoms_cleared_on: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          game_id?: string | null;
          happened_on: string;
          id?: string;
          medical_clearance_on?: string | null;
          notes?: string | null;
          player_id: string;
          symptoms_cleared_on?: string | null;
          updated_at?: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          game_id?: string | null;
          happened_on?: string;
          id?: string;
          medical_clearance_on?: string | null;
          notes?: string | null;
          player_id?: string;
          symptoms_cleared_on?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "concussions_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "concussions_club_id_game_id_fkey";
            columns: ["club_id", "game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "concussions_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "concussions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      consents: {
        Row: {
          club_id: string;
          document_version: string;
          granted_at: string;
          granted_by: string | null;
          id: string;
          kind: Database["public"]["Enums"]["consent_kind"];
          method: Database["public"]["Enums"]["consent_method"];
          player_id: string;
          revoked_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          document_version: string;
          granted_at?: string;
          granted_by?: string | null;
          id?: string;
          kind: Database["public"]["Enums"]["consent_kind"];
          method?: Database["public"]["Enums"]["consent_method"];
          player_id: string;
          revoked_at?: string | null;
        };
        Update: {
          club_id?: string;
          document_version?: string;
          granted_at?: string;
          granted_by?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["consent_kind"];
          method?: Database["public"]["Enums"]["consent_method"];
          player_id?: string;
          revoked_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "consents_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "consents_granted_by_fkey";
            columns: ["granted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      court_bookings: {
        Row: {
          booked_by: string | null;
          cancelled_at: string | null;
          cancelled_by: string | null;
          club_id: string;
          court_id: string;
          created_at: string;
          ends_at: string;
          id: string;
          kind: Database["public"]["Enums"]["booking_kind"];
          note: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["booking_status"];
          title: string | null;
        };
        ComputedFields: never;
        Insert: {
          booked_by?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          club_id: string;
          court_id: string;
          created_at?: string;
          ends_at: string;
          id?: string;
          kind?: Database["public"]["Enums"]["booking_kind"];
          note?: string | null;
          starts_at: string;
          status?: Database["public"]["Enums"]["booking_status"];
          title?: string | null;
        };
        Update: {
          booked_by?: string | null;
          cancelled_at?: string | null;
          cancelled_by?: string | null;
          club_id?: string;
          court_id?: string;
          created_at?: string;
          ends_at?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["booking_kind"];
          note?: string | null;
          starts_at?: string;
          status?: Database["public"]["Enums"]["booking_status"];
          title?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "court_bookings_booked_by_fkey";
            columns: ["booked_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "court_bookings_cancelled_by_fkey";
            columns: ["cancelled_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "court_bookings_club_id_court_id_fkey";
            columns: ["club_id", "court_id"];
            isOneToOne: false;
            referencedRelation: "courts";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "court_bookings_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      courts: {
        Row: {
          active: boolean;
          club_id: string;
          created_at: string;
          id: string;
          name: string;
          sport: string | null;
          venue_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          club_id: string;
          created_at?: string;
          id?: string;
          name: string;
          sport?: string | null;
          venue_id: string;
        };
        Update: {
          active?: boolean;
          club_id?: string;
          created_at?: string;
          id?: string;
          name?: string;
          sport?: string | null;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "courts_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "courts_club_id_venue_id_fkey";
            columns: ["club_id", "venue_id"];
            isOneToOne: false;
            referencedRelation: "venues";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      exercise_templates: {
        Row: {
          category: string;
          description: string;
          key: string;
          material: string | null;
          minutes: number;
          name: string;
          phase: string;
          sport: string | null;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          description: string;
          key: string;
          material?: string | null;
          minutes: number;
          name: string;
          phase: string;
          sport?: string | null;
        };
        Update: {
          category?: string;
          description?: string;
          key?: string;
          material?: string | null;
          minutes?: number;
          name?: string;
          phase?: string;
          sport?: string | null;
        };
        Relationships: [];
      };
      exercises: {
        Row: {
          category: string;
          club_id: string;
          created_at: string;
          created_by: string | null;
          description: string;
          id: string;
          material: string | null;
          minutes: number;
          name: string;
          phase: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          description: string;
          id?: string;
          material?: string | null;
          minutes: number;
          name: string;
          phase: string;
          updated_at?: string;
        };
        Update: {
          category?: string;
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          id?: string;
          material?: string | null;
          minutes?: number;
          name?: string;
          phase?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exercises_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exercises_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      expenses: {
        Row: {
          amount_cents: number;
          category: string;
          club_id: string;
          concept: string;
          created_at: string;
          created_by: string | null;
          document_id: string | null;
          id: string;
          method: string;
          spent_on: string;
          subsidy_line: string | null;
          supplier: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          category: string;
          club_id: string;
          concept: string;
          created_at?: string;
          created_by?: string | null;
          document_id?: string | null;
          id?: string;
          method?: string;
          spent_on: string;
          subsidy_line?: string | null;
          supplier?: string | null;
          updated_at?: string;
        };
        Update: {
          amount_cents?: number;
          category?: string;
          club_id?: string;
          concept?: string;
          created_at?: string;
          created_by?: string | null;
          document_id?: string | null;
          id?: string;
          method?: string;
          spent_on?: string;
          subsidy_line?: string | null;
          supplier?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "expenses_club_id_document_id_fkey";
            columns: ["club_id", "document_id"];
            isOneToOne: false;
            referencedRelation: "club_documents";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "expenses_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      facilities: {
        Row: {
          address: string | null;
          closes_at: string;
          created_at: string;
          id: string;
          institution_id: string;
          municipality: string | null;
          name: string;
          opens_at: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          closes_at?: string;
          created_at?: string;
          id?: string;
          institution_id: string;
          municipality?: string | null;
          name: string;
          opens_at?: string;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          closes_at?: string;
          created_at?: string;
          id?: string;
          institution_id?: string;
          municipality?: string | null;
          name?: string;
          opens_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "facilities_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
      facility_slots: {
        Row: {
          assigned_club: string | null;
          created_at: string;
          created_by: string | null;
          ends_at: string;
          id: string;
          institution_id: string;
          label: string | null;
          notes: string | null;
          space_id: string;
          starts_at: string;
          valid_from: string;
          valid_to: string | null;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          assigned_club?: string | null;
          created_at?: string;
          created_by?: string | null;
          ends_at: string;
          id?: string;
          institution_id: string;
          label?: string | null;
          notes?: string | null;
          space_id: string;
          starts_at: string;
          valid_from?: string;
          valid_to?: string | null;
          weekday: number;
        };
        Update: {
          assigned_club?: string | null;
          created_at?: string;
          created_by?: string | null;
          ends_at?: string;
          id?: string;
          institution_id?: string;
          label?: string | null;
          notes?: string | null;
          space_id?: string;
          starts_at?: string;
          valid_from?: string;
          valid_to?: string | null;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: "facility_slots_assigned_club_fkey";
            columns: ["assigned_club"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "facility_slots_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "facility_slots_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "facility_slots_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "facility_spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      facility_spaces: {
        Row: {
          created_at: string;
          facility_id: string;
          id: string;
          institution_id: string;
          name: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          facility_id: string;
          id?: string;
          institution_id: string;
          name: string;
          sort?: number;
        };
        Update: {
          created_at?: string;
          facility_id?: string;
          id?: string;
          institution_id?: string;
          name?: string;
          sort?: number;
        };
        Relationships: [
          {
            foreignKeyName: "facility_spaces_facility_id_fkey";
            columns: ["facility_id"];
            isOneToOne: false;
            referencedRelation: "facilities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "facility_spaces_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
      fantasy_positions: {
        Row: {
          club_id: string;
          id: string;
          player_id: string;
          position: string;
          valid_from: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          id?: string;
          player_id: string;
          position: string;
          valid_from?: string;
        };
        Update: {
          club_id?: string;
          id?: string;
          player_id?: string;
          position?: string;
          valid_from?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fantasy_positions_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "fantasy_positions_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "fantasy_profiles";
            referencedColumns: ["player_id"];
          },
        ];
      };
      fantasy_profiles: {
        Row: {
          alias: string;
          club_id: string;
          created_at: string;
          dorsal: number | null;
          player_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          alias: string;
          club_id: string;
          created_at?: string;
          dorsal?: number | null;
          player_id: string;
          updated_at?: string;
        };
        Update: {
          alias?: string;
          club_id?: string;
          created_at?: string;
          dorsal?: number | null;
          player_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fantasy_profiles_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      fee_plans: {
        Row: {
          active: boolean;
          amount_cents: number;
          club_id: string;
          created_at: string;
          discounts_apply: boolean;
          id: string;
          installments: number;
          kind: Database["public"]["Enums"]["fee_kind"];
          name: string;
          periodicity: Database["public"]["Enums"]["fee_periodicity"];
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          amount_cents: number;
          club_id: string;
          created_at?: string;
          discounts_apply?: boolean;
          id?: string;
          installments?: number;
          kind?: Database["public"]["Enums"]["fee_kind"];
          name: string;
          periodicity?: Database["public"]["Enums"]["fee_periodicity"];
        };
        Update: {
          active?: boolean;
          amount_cents?: number;
          club_id?: string;
          created_at?: string;
          discounts_apply?: boolean;
          id?: string;
          installments?: number;
          kind?: Database["public"]["Enums"]["fee_kind"];
          name?: string;
          periodicity?: Database["public"]["Enums"]["fee_periodicity"];
        };
        Relationships: [
          {
            foreignKeyName: "fee_plans_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      game_events: {
        Row: {
          club_id: string;
          created_at: string;
          created_by: string | null;
          game_id: string;
          id: string;
          kind: string;
          minute: number;
          note: string | null;
          player_id: string | null;
          player_out_id: string | null;
          points: number | null;
          side: string | null;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          game_id: string;
          id?: string;
          kind: string;
          minute: number;
          note?: string | null;
          player_id?: string | null;
          player_out_id?: string | null;
          points?: number | null;
          side?: string | null;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          game_id?: string;
          id?: string;
          kind?: string;
          minute?: number;
          note?: string | null;
          player_id?: string | null;
          player_out_id?: string | null;
          points?: number | null;
          side?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "game_events_club_id_game_id_fkey";
            columns: ["club_id", "game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "game_events_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "game_events_club_id_player_out_id_fkey";
            columns: ["club_id", "player_out_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "game_events_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      game_periods: {
        Row: {
          club_id: string;
          game_id: string;
          period: number;
          score_against: number;
          score_for: number;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          game_id: string;
          period: number;
          score_against: number;
          score_for: number;
        };
        Update: {
          club_id?: string;
          game_id?: string;
          period?: number;
          score_against?: number;
          score_for?: number;
        };
        Relationships: [
          {
            foreignKeyName: "game_periods_club_id_game_id_fkey";
            columns: ["club_id", "game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      game_players: {
        Row: {
          agarradas: number;
          assists: number;
          club_id: string;
          conversions: number;
          drop_goals: number;
          eliminated: number;
          fouls: number;
          game_id: string;
          goals: number;
          minutes: number | null;
          penalty_goals: number;
          player_id: string;
          points_1: number;
          points_2: number;
          points_3: number;
          red_cards: number;
          starter: boolean;
          tries: number;
          yellow_cards: number;
        };
        ComputedFields: never;
        Insert: {
          agarradas?: number;
          assists?: number;
          club_id: string;
          conversions?: number;
          drop_goals?: number;
          eliminated?: number;
          fouls?: number;
          game_id: string;
          goals?: number;
          minutes?: number | null;
          penalty_goals?: number;
          player_id: string;
          points_1?: number;
          points_2?: number;
          points_3?: number;
          red_cards?: number;
          starter?: boolean;
          tries?: number;
          yellow_cards?: number;
        };
        Update: {
          agarradas?: number;
          assists?: number;
          club_id?: string;
          conversions?: number;
          drop_goals?: number;
          eliminated?: number;
          fouls?: number;
          game_id?: string;
          goals?: number;
          minutes?: number | null;
          penalty_goals?: number;
          player_id?: string;
          points_1?: number;
          points_2?: number;
          points_3?: number;
          red_cards?: number;
          starter?: boolean;
          tries?: number;
          yellow_cards?: number;
        };
        Relationships: [
          {
            foreignKeyName: "game_players_club_id_game_id_fkey";
            columns: ["club_id", "game_id"];
            isOneToOne: false;
            referencedRelation: "games";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "game_players_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      games: {
        Row: {
          club_id: string;
          competition: string | null;
          created_at: string;
          created_by: string | null;
          group_id: string | null;
          id: string;
          is_home: boolean;
          live_ended_at: string | null;
          live_started_at: string | null;
          notes: string | null;
          opponent: string;
          place: string | null;
          score_against: number | null;
          score_for: number | null;
          starts_at: string;
          status: Database["public"]["Enums"]["game_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          competition?: string | null;
          created_at?: string;
          created_by?: string | null;
          group_id?: string | null;
          id?: string;
          is_home?: boolean;
          live_ended_at?: string | null;
          live_started_at?: string | null;
          notes?: string | null;
          opponent: string;
          place?: string | null;
          score_against?: number | null;
          score_for?: number | null;
          starts_at: string;
          status?: Database["public"]["Enums"]["game_status"];
          updated_at?: string;
        };
        Update: {
          club_id?: string;
          competition?: string | null;
          created_at?: string;
          created_by?: string | null;
          group_id?: string | null;
          id?: string;
          is_home?: boolean;
          live_ended_at?: string | null;
          live_started_at?: string | null;
          notes?: string | null;
          opponent?: string;
          place?: string | null;
          score_against?: number | null;
          score_for?: number | null;
          starts_at?: string;
          status?: Database["public"]["Enums"]["game_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "games_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "games_club_id_group_id_fkey";
            columns: ["club_id", "group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "games_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      group_coaches: {
        Row: {
          club_id: string;
          group_id: string;
          is_lead: boolean;
          member_id: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          group_id: string;
          is_lead?: boolean;
          member_id: string;
        };
        Update: {
          club_id?: string;
          group_id?: string;
          is_lead?: boolean;
          member_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_coaches_club_id_group_id_fkey";
            columns: ["club_id", "group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "group_coaches_club_id_member_id_fkey";
            columns: ["club_id", "member_id"];
            isOneToOne: false;
            referencedRelation: "club_members";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      group_players: {
        Row: {
          club_id: string;
          group_id: string;
          joined_on: string;
          player_id: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          group_id: string;
          joined_on?: string;
          player_id: string;
        };
        Update: {
          club_id?: string;
          group_id?: string;
          joined_on?: string;
          player_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_players_club_id_group_id_fkey";
            columns: ["club_id", "group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "group_players_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      groups: {
        Row: {
          active: boolean;
          capacity: number | null;
          category_id: string | null;
          club_id: string;
          created_at: string;
          id: string;
          name: string;
          season_id: string | null;
          show_on_site: boolean;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          capacity?: number | null;
          category_id?: string | null;
          club_id: string;
          created_at?: string;
          id?: string;
          name: string;
          season_id?: string | null;
          show_on_site?: boolean;
        };
        Update: {
          active?: boolean;
          capacity?: number | null;
          category_id?: string | null;
          club_id?: string;
          created_at?: string;
          id?: string;
          name?: string;
          season_id?: string | null;
          show_on_site?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "groups_club_id_category_id_fkey";
            columns: ["club_id", "category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "groups_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "groups_club_id_season_id_fkey";
            columns: ["club_id", "season_id"];
            isOneToOne: false;
            referencedRelation: "seasons";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      injuries: {
        Row: {
          body_part: string;
          club_id: string;
          created_at: string;
          created_by: string | null;
          expected_return_on: string | null;
          happened_on: string;
          id: string;
          kind: string;
          notes: string | null;
          player_id: string;
          returned_on: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body_part: string;
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          expected_return_on?: string | null;
          happened_on: string;
          id?: string;
          kind: string;
          notes?: string | null;
          player_id: string;
          returned_on?: string | null;
          updated_at?: string;
        };
        Update: {
          body_part?: string;
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          expected_return_on?: string | null;
          happened_on?: string;
          id?: string;
          kind?: string;
          notes?: string | null;
          player_id?: string;
          returned_on?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "injuries_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "injuries_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      institution_invitations: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          created_at: string;
          email: string;
          expires_at: string;
          id: string;
          institution_id: string;
          invited_by: string | null;
          revoked_at: string | null;
          role: string;
          school_id: string | null;
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          email: string;
          expires_at?: string;
          id?: string;
          institution_id: string;
          invited_by?: string | null;
          revoked_at?: string | null;
          role: string;
          school_id?: string | null;
          token_hash: string;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          email?: string;
          expires_at?: string;
          id?: string;
          institution_id?: string;
          invited_by?: string | null;
          revoked_at?: string | null;
          role?: string;
          school_id?: string | null;
          token_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "institution_invitations_accepted_by_fkey";
            columns: ["accepted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "institution_invitations_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "institution_invitations_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "institution_invitations_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      institution_members: {
        Row: {
          created_at: string;
          id: string;
          institution_id: string;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          institution_id: string;
          role?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          institution_id?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "institution_members_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "institution_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      institutions: {
        Row: {
          created_at: string;
          id: string;
          kind: string;
          name: string;
          slug: string;
          status: string;
          subsidy_keyword: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          kind?: string;
          name: string;
          slug: string;
          status?: string;
          subsidy_keyword?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: string;
          name?: string;
          slug?: string;
          status?: string;
          subsidy_keyword?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      invitations: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          club_id: string;
          created_at: string;
          email: string;
          expires_at: string;
          guardian_can_manage: boolean | null;
          guardian_receives_comms: boolean | null;
          guardian_relationship:
            | Database["public"]["Enums"]["guardian_relationship"]
            | null;
          id: string;
          invited_by: string | null;
          player_ids: string[];
          revoked_at: string | null;
          role: string;
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          club_id: string;
          created_at?: string;
          email: string;
          expires_at?: string;
          guardian_can_manage?: boolean | null;
          guardian_receives_comms?: boolean | null;
          guardian_relationship?:
            | Database["public"]["Enums"]["guardian_relationship"]
            | null;
          id?: string;
          invited_by?: string | null;
          player_ids?: string[];
          revoked_at?: string | null;
          role: string;
          token_hash: string;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          club_id?: string;
          created_at?: string;
          email?: string;
          expires_at?: string;
          guardian_can_manage?: boolean | null;
          guardian_receives_comms?: boolean | null;
          guardian_relationship?:
            | Database["public"]["Enums"]["guardian_relationship"]
            | null;
          id?: string;
          invited_by?: string | null;
          player_ids?: string[];
          revoked_at?: string | null;
          role?: string;
          token_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invitations_accepted_by_fkey";
            columns: ["accepted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitations_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitations_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitations_role_fkey";
            columns: ["role"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["key"];
          },
        ];
      };
      levels: {
        Row: {
          active: boolean;
          club_id: string;
          created_at: string;
          id: string;
          name: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          club_id: string;
          created_at?: string;
          id?: string;
          name: string;
          sort?: number;
        };
        Update: {
          active?: boolean;
          club_id?: string;
          created_at?: string;
          id?: string;
          name?: string;
          sort?: number;
        };
        Relationships: [
          {
            foreignKeyName: "levels_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      meet_relay_legs: {
        Row: {
          club_id: string;
          leg: number;
          player_id: string;
          relay_id: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          leg: number;
          player_id: string;
          relay_id: string;
        };
        Update: {
          club_id?: string;
          leg?: number;
          player_id?: string;
          relay_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meet_relay_legs_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "meet_relay_legs_club_id_relay_id_fkey";
            columns: ["club_id", "relay_id"];
            isOneToOne: false;
            referencedRelation: "meet_relays";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      meet_relays: {
        Row: {
          club_id: string;
          created_at: string;
          event: string;
          id: string;
          meet_id: string;
          position: number | null;
          team_name: string;
          time_ms: number | null;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          event: string;
          id?: string;
          meet_id: string;
          position?: number | null;
          team_name: string;
          time_ms?: number | null;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          event?: string;
          id?: string;
          meet_id?: string;
          position?: number | null;
          team_name?: string;
          time_ms?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "meet_relays_club_id_meet_id_fkey";
            columns: ["club_id", "meet_id"];
            isOneToOne: false;
            referencedRelation: "meets";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      meet_results: {
        Row: {
          club_id: string;
          created_at: string;
          d_score_milli: number | null;
          distance_cm: number | null;
          e_score_milli: number | null;
          event: string;
          id: string;
          meet_id: string;
          penalty_milli: number | null;
          player_id: string;
          position: number | null;
          score_milli: number | null;
          time_ms: number | null;
          wind_ms: number | null;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          d_score_milli?: number | null;
          distance_cm?: number | null;
          e_score_milli?: number | null;
          event: string;
          id?: string;
          meet_id: string;
          penalty_milli?: number | null;
          player_id: string;
          position?: number | null;
          score_milli?: number | null;
          time_ms?: number | null;
          wind_ms?: number | null;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          d_score_milli?: number | null;
          distance_cm?: number | null;
          e_score_milli?: number | null;
          event?: string;
          id?: string;
          meet_id?: string;
          penalty_milli?: number | null;
          player_id?: string;
          position?: number | null;
          score_milli?: number | null;
          time_ms?: number | null;
          wind_ms?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "meet_results_club_id_meet_id_fkey";
            columns: ["club_id", "meet_id"];
            isOneToOne: false;
            referencedRelation: "meets";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "meet_results_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      meets: {
        Row: {
          club_id: string;
          created_at: string;
          created_by: string | null;
          held_on: string;
          id: string;
          name: string;
          notes: string | null;
          place: string | null;
          pool_length: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          held_on: string;
          id?: string;
          name: string;
          notes?: string | null;
          place?: string | null;
          pool_length?: number | null;
          updated_at?: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          held_on?: string;
          id?: string;
          name?: string;
          notes?: string | null;
          place?: string | null;
          pool_length?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meets_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meets_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      modules: {
        Row: {
          description: string;
          is_available: boolean;
          key: string;
          name: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          description?: string;
          is_available?: boolean;
          key: string;
          name: string;
          sort?: number;
        };
        Update: {
          description?: string;
          is_available?: boolean;
          key?: string;
          name?: string;
          sort?: number;
        };
        Relationships: [];
      };
      online_payments: {
        Row: {
          amount_cents: number;
          charge_id: string;
          club_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          paid_at: string | null;
          payment_intent: string | null;
          status: string;
          stripe_account_id: string;
          stripe_session_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          charge_id: string;
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          paid_at?: string | null;
          payment_intent?: string | null;
          status?: string;
          stripe_account_id: string;
          stripe_session_id: string;
        };
        Update: {
          amount_cents?: number;
          charge_id?: string;
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          paid_at?: string | null;
          payment_intent?: string | null;
          status?: string;
          stripe_account_id?: string;
          stripe_session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "online_payments_club_id_charge_id_fkey";
            columns: ["club_id", "charge_id"];
            isOneToOne: false;
            referencedRelation: "charges";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "online_payments_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount_cents: number;
          charge_id: string;
          club_id: string;
          created_at: string;
          id: string;
          method: Database["public"]["Enums"]["payment_method"];
          paid_on: string;
          receipt_number: number;
          recorded_by: string | null;
          reference: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          charge_id: string;
          club_id: string;
          created_at?: string;
          id?: string;
          method: Database["public"]["Enums"]["payment_method"];
          paid_on?: string;
          receipt_number?: number;
          recorded_by?: string | null;
          reference?: string | null;
        };
        Update: {
          amount_cents?: number;
          charge_id?: string;
          club_id?: string;
          created_at?: string;
          id?: string;
          method?: Database["public"]["Enums"]["payment_method"];
          paid_on?: string;
          receipt_number?: number;
          recorded_by?: string | null;
          reference?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payments_club_id_charge_id_fkey";
            columns: ["club_id", "charge_id"];
            isOneToOne: false;
            referencedRelation: "charges";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "payments_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      permissions: {
        Row: {
          assignable: boolean;
          description: string;
          key: string;
        };
        ComputedFields: never;
        Insert: {
          assignable?: boolean;
          description?: string;
          key: string;
        };
        Update: {
          assignable?: boolean;
          description?: string;
          key?: string;
        };
        Relationships: [];
      };
      photo_albums: {
        Row: {
          club_id: string;
          created_at: string;
          created_by: string | null;
          description: string | null;
          group_id: string | null;
          id: string;
          taken_on: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          group_id?: string | null;
          id?: string;
          taken_on?: string;
          title: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          group_id?: string | null;
          id?: string;
          taken_on?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photo_albums_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "photo_albums_club_id_group_id_fkey";
            columns: ["club_id", "group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "photo_albums_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      photo_removal_requests: {
        Row: {
          club_id: string;
          created_at: string;
          id: string;
          item_id: string;
          player_id: string;
          reason: string | null;
          requested_by: string | null;
          resolution: string | null;
          resolved_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          id?: string;
          item_id: string;
          player_id: string;
          reason?: string | null;
          requested_by?: string | null;
          resolution?: string | null;
          resolved_at?: string | null;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          id?: string;
          item_id?: string;
          player_id?: string;
          reason?: string | null;
          requested_by?: string | null;
          resolution?: string | null;
          resolved_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "photo_removal_requests_club_id_item_id_fkey";
            columns: ["club_id", "item_id"];
            isOneToOne: false;
            referencedRelation: "album_items";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "photo_removal_requests_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "photo_removal_requests_requested_by_fkey";
            columns: ["requested_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      photo_tags: {
        Row: {
          club_id: string;
          item_id: string;
          player_id: string;
          tagged_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          item_id: string;
          player_id: string;
          tagged_by?: string | null;
        };
        Update: {
          club_id?: string;
          item_id?: string;
          player_id?: string;
          tagged_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "photo_tags_club_id_item_id_fkey";
            columns: ["club_id", "item_id"];
            isOneToOne: false;
            referencedRelation: "album_items";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "photo_tags_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "photo_tags_tagged_by_fkey";
            columns: ["tagged_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      plan_modules: {
        Row: {
          module_key: string;
          plan_key: string;
        };
        ComputedFields: never;
        Insert: {
          module_key: string;
          plan_key: string;
        };
        Update: {
          module_key?: string;
          plan_key?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_modules_module_key_fkey";
            columns: ["module_key"];
            isOneToOne: false;
            referencedRelation: "modules";
            referencedColumns: ["key"];
          },
          {
            foreignKeyName: "plan_modules_plan_key_fkey";
            columns: ["plan_key"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["key"];
          },
        ];
      };
      plans: {
        Row: {
          active: boolean;
          is_public: boolean;
          key: string;
          max_players: number | null;
          max_staff: number | null;
          monthly_price_cents: number | null;
          name: string;
          trial_days: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          is_public?: boolean;
          key: string;
          max_players?: number | null;
          max_staff?: number | null;
          monthly_price_cents?: number | null;
          name: string;
          trial_days?: number;
        };
        Update: {
          active?: boolean;
          is_public?: boolean;
          key?: string;
          max_players?: number | null;
          max_staff?: number | null;
          monthly_price_cents?: number | null;
          name?: string;
          trial_days?: number;
        };
        Relationships: [];
      };
      platform_admins: {
        Row: {
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_admins_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      player_cards: {
        Row: {
          club_id: string;
          issued_at: string;
          player_id: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          issued_at?: string;
          player_id: string;
          version?: number;
        };
        Update: {
          club_id?: string;
          issued_at?: string;
          player_id?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "player_cards_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      player_care: {
        Row: {
          allergies: string | null;
          club_id: string;
          conditions: string | null;
          emergency_name: string | null;
          emergency_phone: string | null;
          medication: string | null;
          notes: string | null;
          player_id: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          allergies?: string | null;
          club_id: string;
          conditions?: string | null;
          emergency_name?: string | null;
          emergency_phone?: string | null;
          medication?: string | null;
          notes?: string | null;
          player_id: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          allergies?: string | null;
          club_id?: string;
          conditions?: string | null;
          emergency_name?: string | null;
          emergency_phone?: string | null;
          medication?: string | null;
          notes?: string | null;
          player_id?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "player_care_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "player_care_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      player_evaluations: {
        Row: {
          author_id: string | null;
          club_id: string;
          comment: string | null;
          created_at: string;
          id: string;
          player_id: string;
          published_at: string | null;
          scores: NonNullable<Json>;
          season_id: string;
          status: string;
          term: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          club_id: string;
          comment?: string | null;
          created_at?: string;
          id?: string;
          player_id: string;
          published_at?: string | null;
          scores: NonNullable<Json>;
          season_id: string;
          status?: string;
          term: number;
          updated_at?: string;
        };
        Update: {
          author_id?: string | null;
          club_id?: string;
          comment?: string | null;
          created_at?: string;
          id?: string;
          player_id?: string;
          published_at?: string | null;
          scores?: NonNullable<Json>;
          season_id?: string;
          status?: string;
          term?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "player_evaluations_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "player_evaluations_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "player_evaluations_club_id_season_id_fkey";
            columns: ["club_id", "season_id"];
            isOneToOne: false;
            referencedRelation: "seasons";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      player_fee_plans: {
        Row: {
          club_id: string;
          created_at: string;
          custom_amount_cents: number | null;
          ends_on: string | null;
          fee_plan_id: string;
          id: string;
          installments: number | null;
          player_id: string;
          starts_on: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          custom_amount_cents?: number | null;
          ends_on?: string | null;
          fee_plan_id: string;
          id?: string;
          installments?: number | null;
          player_id: string;
          starts_on?: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          custom_amount_cents?: number | null;
          ends_on?: string | null;
          fee_plan_id?: string;
          id?: string;
          installments?: number | null;
          player_id?: string;
          starts_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "player_fee_plans_club_id_fee_plan_id_fkey";
            columns: ["club_id", "fee_plan_id"];
            isOneToOne: false;
            referencedRelation: "fee_plans";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "player_fee_plans_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      player_guardians: {
        Row: {
          can_manage: boolean;
          club_id: string;
          created_at: string;
          player_id: string;
          receives_comms: boolean;
          relationship: Database["public"]["Enums"]["guardian_relationship"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          can_manage?: boolean;
          club_id: string;
          created_at?: string;
          player_id: string;
          receives_comms?: boolean;
          relationship?: Database["public"]["Enums"]["guardian_relationship"];
          user_id: string;
        };
        Update: {
          can_manage?: boolean;
          club_id?: string;
          created_at?: string;
          player_id?: string;
          receives_comms?: boolean;
          relationship?: Database["public"]["Enums"]["guardian_relationship"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "player_guardians_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "player_guardians_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      player_notes: {
        Row: {
          author_id: string | null;
          body: string;
          club_id: string;
          created_at: string;
          id: string;
          player_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body: string;
          club_id: string;
          created_at?: string;
          id?: string;
          player_id: string;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          club_id?: string;
          created_at?: string;
          id?: string;
          player_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "player_notes_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "player_notes_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      players: {
        Row: {
          adapted: boolean;
          birth_date: string | null;
          category_id: string | null;
          club_id: string;
          contact_email: string | null;
          contact_phone: string | null;
          created_at: string;
          first_name: string;
          id: string;
          joined_on: string;
          large_family: boolean;
          large_family_until: string | null;
          last_name: string;
          left_on: string | null;
          level_id: string | null;
          municipality: string | null;
          photo_path: string | null;
          sex: string | null;
          status: Database["public"]["Enums"]["player_status"];
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          adapted?: boolean;
          birth_date?: string | null;
          category_id?: string | null;
          club_id: string;
          contact_email?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          first_name: string;
          id?: string;
          joined_on?: string;
          large_family?: boolean;
          large_family_until?: string | null;
          last_name: string;
          left_on?: string | null;
          level_id?: string | null;
          municipality?: string | null;
          photo_path?: string | null;
          sex?: string | null;
          status?: Database["public"]["Enums"]["player_status"];
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          adapted?: boolean;
          birth_date?: string | null;
          category_id?: string | null;
          club_id?: string;
          contact_email?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          first_name?: string;
          id?: string;
          joined_on?: string;
          large_family?: boolean;
          large_family_until?: string | null;
          last_name?: string;
          left_on?: string | null;
          level_id?: string | null;
          municipality?: string | null;
          photo_path?: string | null;
          sex?: string | null;
          status?: Database["public"]["Enums"]["player_status"];
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "players_club_id_category_id_fkey";
            columns: ["club_id", "category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "players_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "players_club_id_level_id_fkey";
            columns: ["club_id", "level_id"];
            isOneToOne: false;
            referencedRelation: "levels";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "players_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      poll_options: {
        Row: {
          announcement_id: string;
          club_id: string;
          id: string;
          label: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          announcement_id: string;
          club_id: string;
          id?: string;
          label: string;
          position: number;
        };
        Update: {
          announcement_id?: string;
          club_id?: string;
          id?: string;
          label?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "poll_options_announcement_id_fkey";
            columns: ["announcement_id"];
            isOneToOne: false;
            referencedRelation: "announcement_polls";
            referencedColumns: ["announcement_id"];
          },
          {
            foreignKeyName: "poll_options_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      poll_votes: {
        Row: {
          announcement_id: string;
          club_id: string;
          option_id: string;
          user_id: string;
          voted_at: string;
        };
        ComputedFields: never;
        Insert: {
          announcement_id: string;
          club_id: string;
          option_id: string;
          user_id: string;
          voted_at?: string;
        };
        Update: {
          announcement_id?: string;
          club_id?: string;
          option_id?: string;
          user_id?: string;
          voted_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "poll_votes_announcement_id_option_id_fkey";
            columns: ["announcement_id", "option_id"];
            isOneToOne: false;
            referencedRelation: "poll_options";
            referencedColumns: ["announcement_id", "id"];
          },
          {
            foreignKeyName: "poll_votes_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "poll_votes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          created_at: string;
          full_name: string;
          id: string;
          locale: string;
          phone: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          created_at?: string;
          full_name?: string;
          id: string;
          locale?: string;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_path?: string | null;
          created_at?: string;
          full_name?: string;
          id?: string;
          locale?: string;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      protection_notes: {
        Row: {
          author_id: string | null;
          body: string;
          club_id: string;
          created_at: string;
          id: string;
          request_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body: string;
          club_id: string;
          created_at?: string;
          id?: string;
          request_id: string;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          club_id?: string;
          created_at?: string;
          id?: string;
          request_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "protection_notes_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "protection_notes_club_id_request_id_fkey";
            columns: ["club_id", "request_id"];
            isOneToOne: false;
            referencedRelation: "protection_requests";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      protection_requests: {
        Row: {
          club_id: string;
          contact_phone: string | null;
          created_at: string;
          created_by: string;
          handler: string | null;
          id: string;
          message: string;
          status: string;
          updated_at: string;
          wants_contact: boolean;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          contact_phone?: string | null;
          created_at?: string;
          created_by?: string;
          handler?: string | null;
          id?: string;
          message: string;
          status?: string;
          updated_at?: string;
          wants_contact?: boolean;
        };
        Update: {
          club_id?: string;
          contact_phone?: string | null;
          created_at?: string;
          created_by?: string;
          handler?: string | null;
          id?: string;
          message?: string;
          status?: string;
          updated_at?: string;
          wants_contact?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "protection_requests_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "protection_requests_club_id_handler_fkey";
            columns: ["club_id", "handler"];
            isOneToOne: false;
            referencedRelation: "club_members";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "protection_requests_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          last_used_at: string | null;
          p256dh: string;
          user_agent: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          last_used_at?: string | null;
          p256dh: string;
          user_agent?: string | null;
          user_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          last_used_at?: string | null;
          p256dh?: string;
          user_agent?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      qualifying_standards: {
        Row: {
          category_id: string | null;
          club_id: string;
          created_at: string;
          distance_cm: number | null;
          event: string;
          id: string;
          label: string;
          pool_length: number | null;
          score_milli: number | null;
          sex: string | null;
          time_ms: number | null;
          valid_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          club_id: string;
          created_at?: string;
          distance_cm?: number | null;
          event: string;
          id?: string;
          label: string;
          pool_length?: number | null;
          score_milli?: number | null;
          sex?: string | null;
          time_ms?: number | null;
          valid_until?: string | null;
        };
        Update: {
          category_id?: string | null;
          club_id?: string;
          created_at?: string;
          distance_cm?: number | null;
          event?: string;
          id?: string;
          label?: string;
          pool_length?: number | null;
          score_milli?: number | null;
          sex?: string | null;
          time_ms?: number | null;
          valid_until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "qualifying_standards_club_id_category_id_fkey";
            columns: ["club_id", "category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "qualifying_standards_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      registration_requests: {
        Row: {
          applicant: string;
          birth_date: string;
          club_id: string;
          consent_data: boolean;
          consent_image: boolean;
          consent_travel: boolean;
          consent_version: string;
          contact_email: string;
          contact_name: string;
          contact_phone: string | null;
          created_at: string;
          first_name: string;
          group_id: string | null;
          handled_at: string | null;
          handled_by: string | null;
          id: string;
          lang: string;
          last_name: string;
          message: string | null;
          municipality: string | null;
          player_id: string | null;
          relationship:
            | Database["public"]["Enums"]["guardian_relationship"]
            | null;
          sex: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          applicant?: string;
          birth_date: string;
          club_id: string;
          consent_data: boolean;
          consent_image?: boolean;
          consent_travel?: boolean;
          consent_version: string;
          contact_email: string;
          contact_name: string;
          contact_phone?: string | null;
          created_at?: string;
          first_name: string;
          group_id?: string | null;
          handled_at?: string | null;
          handled_by?: string | null;
          id?: string;
          lang?: string;
          last_name: string;
          message?: string | null;
          municipality?: string | null;
          player_id?: string | null;
          relationship?:
            | Database["public"]["Enums"]["guardian_relationship"]
            | null;
          sex?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          applicant?: string;
          birth_date?: string;
          club_id?: string;
          consent_data?: boolean;
          consent_image?: boolean;
          consent_travel?: boolean;
          consent_version?: string;
          contact_email?: string;
          contact_name?: string;
          contact_phone?: string | null;
          created_at?: string;
          first_name?: string;
          group_id?: string | null;
          handled_at?: string | null;
          handled_by?: string | null;
          id?: string;
          lang?: string;
          last_name?: string;
          message?: string | null;
          municipality?: string | null;
          player_id?: string | null;
          relationship?:
            | Database["public"]["Enums"]["guardian_relationship"]
            | null;
          sex?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "registration_requests_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "registration_requests_club_id_group_id_fkey";
            columns: ["club_id", "group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "registration_requests_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "registration_requests_handled_by_fkey";
            columns: ["handled_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      role_permissions: {
        Row: {
          permission_key: string;
          role_key: string;
        };
        ComputedFields: never;
        Insert: {
          permission_key: string;
          role_key: string;
        };
        Update: {
          permission_key?: string;
          role_key?: string;
        };
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_key_fkey";
            columns: ["permission_key"];
            isOneToOne: false;
            referencedRelation: "permissions";
            referencedColumns: ["key"];
          },
          {
            foreignKeyName: "role_permissions_role_key_fkey";
            columns: ["role_key"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["key"];
          },
        ];
      };
      roles: {
        Row: {
          customizable: boolean;
          description: string;
          is_staff: boolean;
          key: string;
          name: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          customizable?: boolean;
          description?: string;
          is_staff?: boolean;
          key: string;
          name: string;
          sort?: number;
        };
        Update: {
          customizable?: boolean;
          description?: string;
          is_staff?: boolean;
          key?: string;
          name?: string;
          sort?: number;
        };
        Relationships: [];
      };
      school_competitions: {
        Row: {
          category: string;
          created_at: string;
          edition_id: string;
          gender: string;
          id: string;
          institution_id: string;
          points_draw: number;
          points_loss: number;
          points_win: number;
          sport: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          created_at?: string;
          edition_id: string;
          gender: string;
          id?: string;
          institution_id: string;
          points_draw?: number;
          points_loss?: number;
          points_win?: number;
          sport: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          edition_id?: string;
          gender?: string;
          id?: string;
          institution_id?: string;
          points_draw?: number;
          points_loss?: number;
          points_win?: number;
          sport?: string;
        };
        Relationships: [
          {
            foreignKeyName: "school_competitions_edition_id_fkey";
            columns: ["edition_id"];
            isOneToOne: false;
            referencedRelation: "school_editions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_competitions_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
      school_editions: {
        Row: {
          created_at: string;
          ends_on: string;
          id: string;
          institution_id: string;
          name: string;
          notes: string | null;
          registration_closes_on: string;
          starts_on: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_on: string;
          id?: string;
          institution_id: string;
          name: string;
          notes?: string | null;
          registration_closes_on: string;
          starts_on: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          ends_on?: string;
          id?: string;
          institution_id?: string;
          name?: string;
          notes?: string | null;
          registration_closes_on?: string;
          starts_on?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "school_editions_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
      school_matches: {
        Row: {
          away_score: number | null;
          away_team: string;
          competition_id: string;
          created_at: string;
          home_score: number | null;
          home_team: string;
          id: string;
          institution_id: string;
          place: string | null;
          round: number;
          space_id: string | null;
          starts_at: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          away_score?: number | null;
          away_team: string;
          competition_id: string;
          created_at?: string;
          home_score?: number | null;
          home_team: string;
          id?: string;
          institution_id: string;
          place?: string | null;
          round?: number;
          space_id?: string | null;
          starts_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          away_score?: number | null;
          away_team?: string;
          competition_id?: string;
          created_at?: string;
          home_score?: number | null;
          home_team?: string;
          id?: string;
          institution_id?: string;
          place?: string | null;
          round?: number;
          space_id?: string | null;
          starts_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "school_matches_away_team_fkey";
            columns: ["away_team"];
            isOneToOne: false;
            referencedRelation: "school_teams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_matches_competition_id_fkey";
            columns: ["competition_id"];
            isOneToOne: false;
            referencedRelation: "school_competitions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_matches_home_team_fkey";
            columns: ["home_team"];
            isOneToOne: false;
            referencedRelation: "school_teams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_matches_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_matches_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "facility_spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      school_members: {
        Row: {
          created_at: string;
          id: string;
          institution_id: string;
          school_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          institution_id: string;
          school_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          institution_id?: string;
          school_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "school_members_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_members_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      school_teams: {
        Row: {
          competition_id: string;
          created_at: string;
          created_by: string | null;
          entrant_club: string | null;
          female_count: number;
          id: string;
          institution_id: string;
          male_count: number;
          name: string;
          school_id: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          competition_id: string;
          created_at?: string;
          created_by?: string | null;
          entrant_club?: string | null;
          female_count?: number;
          id?: string;
          institution_id: string;
          male_count?: number;
          name: string;
          school_id?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          competition_id?: string;
          created_at?: string;
          created_by?: string | null;
          entrant_club?: string | null;
          female_count?: number;
          id?: string;
          institution_id?: string;
          male_count?: number;
          name?: string;
          school_id?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "school_teams_competition_id_fkey";
            columns: ["competition_id"];
            isOneToOne: false;
            referencedRelation: "school_competitions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_teams_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_teams_entrant_club_fkey";
            columns: ["entrant_club"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_teams_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "school_teams_school_id_fkey";
            columns: ["school_id"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id"];
          },
        ];
      };
      schools: {
        Row: {
          code: string | null;
          created_at: string;
          id: string;
          institution_id: string;
          kind: string;
          municipality: string | null;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          code?: string | null;
          created_at?: string;
          id?: string;
          institution_id: string;
          kind?: string;
          municipality?: string | null;
          name: string;
          updated_at?: string;
        };
        Update: {
          code?: string | null;
          created_at?: string;
          id?: string;
          institution_id?: string;
          kind?: string;
          municipality?: string | null;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "schools_institution_id_fkey";
            columns: ["institution_id"];
            isOneToOne: false;
            referencedRelation: "institutions";
            referencedColumns: ["id"];
          },
        ];
      };
      seasons: {
        Row: {
          club_id: string;
          created_at: string;
          ends_on: string;
          id: string;
          is_current: boolean;
          name: string;
          starts_on: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          ends_on: string;
          id?: string;
          is_current?: boolean;
          name: string;
          starts_on: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          ends_on?: string;
          id?: string;
          is_current?: boolean;
          name?: string;
          starts_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "seasons_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      sepa_batch_items: {
        Row: {
          amount_cents: number;
          batch_id: string;
          charge_id: string;
          club_id: string;
          mandate_id: string;
          payment_id: string | null;
          sequence: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          batch_id: string;
          charge_id: string;
          club_id: string;
          mandate_id: string;
          payment_id?: string | null;
          sequence: string;
          status?: string;
        };
        Update: {
          amount_cents?: number;
          batch_id?: string;
          charge_id?: string;
          club_id?: string;
          mandate_id?: string;
          payment_id?: string | null;
          sequence?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sepa_batch_items_club_id_batch_id_fkey";
            columns: ["club_id", "batch_id"];
            isOneToOne: false;
            referencedRelation: "sepa_batches";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "sepa_batch_items_club_id_charge_id_fkey";
            columns: ["club_id", "charge_id"];
            isOneToOne: false;
            referencedRelation: "charges";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "sepa_batch_items_club_id_mandate_id_fkey";
            columns: ["club_id", "mandate_id"];
            isOneToOne: false;
            referencedRelation: "sepa_mandates";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "sepa_batch_items_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
        ];
      };
      sepa_batches: {
        Row: {
          club_id: string;
          collected_on: string | null;
          collection_date: string;
          created_at: string;
          created_by: string | null;
          id: string;
          message_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          collected_on?: string | null;
          collection_date: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          message_id: string;
          status?: string;
        };
        Update: {
          club_id?: string;
          collected_on?: string | null;
          collection_date?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          message_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sepa_batches_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sepa_batches_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      sepa_mandates: {
        Row: {
          club_id: string;
          created_at: string;
          debtor_name: string;
          first_collected_on: string | null;
          iban: string;
          id: string;
          player_id: string;
          recorded_by: string | null;
          reference: string;
          revoked_at: string | null;
          signed_on: string;
          signed_online: boolean;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          debtor_name: string;
          first_collected_on?: string | null;
          iban: string;
          id?: string;
          player_id: string;
          recorded_by?: string | null;
          reference: string;
          revoked_at?: string | null;
          signed_on: string;
          signed_online?: boolean;
          status?: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          debtor_name?: string;
          first_collected_on?: string | null;
          iban?: string;
          id?: string;
          player_id?: string;
          recorded_by?: string | null;
          reference?: string;
          revoked_at?: string | null;
          signed_on?: string;
          signed_online?: boolean;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sepa_mandates_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "sepa_mandates_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      session_plan_items: {
        Row: {
          club_id: string;
          description: string | null;
          exercise_id: string | null;
          id: string;
          minutes: number;
          name: string;
          phase: string;
          position: number;
          session_id: string;
          template_key: string | null;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          description?: string | null;
          exercise_id?: string | null;
          id?: string;
          minutes: number;
          name: string;
          phase: string;
          position: number;
          session_id: string;
          template_key?: string | null;
        };
        Update: {
          club_id?: string;
          description?: string | null;
          exercise_id?: string | null;
          id?: string;
          minutes?: number;
          name?: string;
          phase?: string;
          position?: number;
          session_id?: string;
          template_key?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "session_plan_items_club_id_exercise_id_fkey";
            columns: ["club_id", "exercise_id"];
            isOneToOne: false;
            referencedRelation: "exercises";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "session_plan_items_club_id_session_id_fkey";
            columns: ["club_id", "session_id"];
            isOneToOne: false;
            referencedRelation: "training_sessions";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "session_plan_items_template_key_fkey";
            columns: ["template_key"];
            isOneToOne: false;
            referencedRelation: "exercise_templates";
            referencedColumns: ["key"];
          },
        ];
      };
      session_rsvps: {
        Row: {
          club_id: string;
          player_id: string;
          responded_at: string;
          responded_by: string | null;
          response: Database["public"]["Enums"]["rsvp_response"];
          session_id: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          player_id: string;
          responded_at?: string;
          responded_by?: string | null;
          response: Database["public"]["Enums"]["rsvp_response"];
          session_id: string;
        };
        Update: {
          club_id?: string;
          player_id?: string;
          responded_at?: string;
          responded_by?: string | null;
          response?: Database["public"]["Enums"]["rsvp_response"];
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "session_rsvps_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "session_rsvps_club_id_session_id_fkey";
            columns: ["club_id", "session_id"];
            isOneToOne: false;
            referencedRelation: "training_sessions";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "session_rsvps_responded_by_fkey";
            columns: ["responded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_orders: {
        Row: {
          charge_id: string | null;
          club_id: string;
          created_at: string;
          id: string;
          ordered_by: string | null;
          personalization: string | null;
          player_id: string;
          product_id: string;
          quantity: number;
          size: string | null;
          status: string;
          unit_price_cents: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          charge_id?: string | null;
          club_id: string;
          created_at?: string;
          id?: string;
          ordered_by?: string | null;
          personalization?: string | null;
          player_id: string;
          product_id: string;
          quantity?: number;
          size?: string | null;
          status?: string;
          unit_price_cents: number;
          updated_at?: string;
        };
        Update: {
          charge_id?: string | null;
          club_id?: string;
          created_at?: string;
          id?: string;
          ordered_by?: string | null;
          personalization?: string | null;
          player_id?: string;
          product_id?: string;
          quantity?: number;
          size?: string | null;
          status?: string;
          unit_price_cents?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shop_orders_club_id_charge_id_fkey";
            columns: ["club_id", "charge_id"];
            isOneToOne: false;
            referencedRelation: "charges";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "shop_orders_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "shop_orders_club_id_product_id_fkey";
            columns: ["club_id", "product_id"];
            isOneToOne: false;
            referencedRelation: "shop_products";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "shop_orders_ordered_by_fkey";
            columns: ["ordered_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_products: {
        Row: {
          active: boolean;
          club_id: string;
          created_at: string;
          description: string | null;
          id: string;
          name: string;
          personalization: boolean;
          price_cents: number;
          sizes: string[];
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          club_id: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
          personalization?: boolean;
          price_cents: number;
          sizes?: string[];
        };
        Update: {
          active?: boolean;
          club_id?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
          personalization?: boolean;
          price_cents?: number;
          sizes?: string[];
        };
        Relationships: [
          {
            foreignKeyName: "shop_products_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      site_posts: {
        Row: {
          author_id: string | null;
          body: string;
          body_en: string | null;
          club_id: string;
          cover_path: string | null;
          created_at: string;
          excerpt: string | null;
          id: string;
          published_at: string | null;
          slug: string;
          title: string;
          title_en: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          body: string;
          body_en?: string | null;
          club_id: string;
          cover_path?: string | null;
          created_at?: string;
          excerpt?: string | null;
          id?: string;
          published_at?: string | null;
          slug: string;
          title: string;
          title_en?: string | null;
          updated_at?: string;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          body_en?: string | null;
          club_id?: string;
          cover_path?: string | null;
          created_at?: string;
          excerpt?: string | null;
          id?: string;
          published_at?: string | null;
          slug?: string;
          title?: string;
          title_en?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "site_posts_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "site_posts_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      sponsors: {
        Row: {
          active: boolean;
          club_id: string;
          created_at: string;
          id: string;
          logo_path: string | null;
          name: string;
          sort: number;
          tier: Database["public"]["Enums"]["sponsor_tier"];
          url: string | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          club_id: string;
          created_at?: string;
          id?: string;
          logo_path?: string | null;
          name: string;
          sort?: number;
          tier?: Database["public"]["Enums"]["sponsor_tier"];
          url?: string | null;
        };
        Update: {
          active?: boolean;
          club_id?: string;
          created_at?: string;
          id?: string;
          logo_path?: string | null;
          name?: string;
          sort?: number;
          tier?: Database["public"]["Enums"]["sponsor_tier"];
          url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "sponsors_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      sticker_cards: {
        Row: {
          active: boolean;
          created_at: string;
          facility_id: string | null;
          id: string;
          kind: string;
          of_club_id: string | null;
          player_id: string | null;
          rarity: string;
          sport: string | null;
          subtitle: string | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          facility_id?: string | null;
          id?: string;
          kind: string;
          of_club_id?: string | null;
          player_id?: string | null;
          rarity?: string;
          sport?: string | null;
          subtitle?: string | null;
          title: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          facility_id?: string | null;
          id?: string;
          kind?: string;
          of_club_id?: string | null;
          player_id?: string | null;
          rarity?: string;
          sport?: string | null;
          subtitle?: string | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sticker_cards_facility_id_fkey";
            columns: ["facility_id"];
            isOneToOne: false;
            referencedRelation: "facilities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sticker_cards_of_club_id_fkey";
            columns: ["of_club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sticker_cards_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      sticker_collection: {
        Row: {
          card_id: string;
          club_id: string;
          copies: number;
          first_at: string;
          player_id: string;
        };
        ComputedFields: never;
        Insert: {
          card_id: string;
          club_id: string;
          copies?: number;
          first_at?: string;
          player_id: string;
        };
        Update: {
          card_id?: string;
          club_id?: string;
          copies?: number;
          first_at?: string;
          player_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sticker_collection_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: false;
            referencedRelation: "sticker_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sticker_collection_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sticker_collection_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      sticker_pack_cards: {
        Row: {
          card_id: string;
          club_id: string;
          is_new: boolean;
          pack_id: string;
          slot: number;
        };
        ComputedFields: never;
        Insert: {
          card_id: string;
          club_id: string;
          is_new: boolean;
          pack_id: string;
          slot: number;
        };
        Update: {
          card_id?: string;
          club_id?: string;
          is_new?: boolean;
          pack_id?: string;
          slot?: number;
        };
        Relationships: [
          {
            foreignKeyName: "sticker_pack_cards_card_id_fkey";
            columns: ["card_id"];
            isOneToOne: false;
            referencedRelation: "sticker_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sticker_pack_cards_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sticker_pack_cards_pack_id_fkey";
            columns: ["pack_id"];
            isOneToOne: false;
            referencedRelation: "sticker_packs";
            referencedColumns: ["id"];
          },
        ];
      };
      sticker_packs: {
        Row: {
          club_id: string;
          id: string;
          of_players: number;
          opened_at: string;
          player_id: string;
          points: number;
          rank: number;
          tier: number;
          week_start: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          id?: string;
          of_players: number;
          opened_at?: string;
          player_id: string;
          points: number;
          rank: number;
          tier: number;
          week_start: string;
        };
        Update: {
          club_id?: string;
          id?: string;
          of_players?: number;
          opened_at?: string;
          player_id?: string;
          points?: number;
          rank?: number;
          tier?: number;
          week_start?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sticker_packs_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      tactic_boards: {
        Row: {
          club_id: string;
          created_at: string;
          created_by: string | null;
          data: NonNullable<Json>;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          data?: NonNullable<Json>;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          data?: NonNullable<Json>;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tactic_boards_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tactic_boards_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      tournament_charges: {
        Row: {
          charge_id: string;
          club_id: string;
          entry_id: string;
        };
        ComputedFields: never;
        Insert: {
          charge_id: string;
          club_id: string;
          entry_id: string;
        };
        Update: {
          charge_id?: string;
          club_id?: string;
          entry_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tournament_charges_club_id_charge_id_fkey";
            columns: ["club_id", "charge_id"];
            isOneToOne: false;
            referencedRelation: "charges";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "tournament_charges_club_id_entry_id_fkey";
            columns: ["club_id", "entry_id"];
            isOneToOne: false;
            referencedRelation: "tournament_entries";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      tournament_entries: {
        Row: {
          club_id: string;
          created_at: string;
          group_no: number | null;
          id: string;
          note: string | null;
          partner_id: string | null;
          player_id: string;
          registered_by: string | null;
          seed: number | null;
          tournament_id: string;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          created_at?: string;
          group_no?: number | null;
          id?: string;
          note?: string | null;
          partner_id?: string | null;
          player_id: string;
          registered_by?: string | null;
          seed?: number | null;
          tournament_id: string;
        };
        Update: {
          club_id?: string;
          created_at?: string;
          group_no?: number | null;
          id?: string;
          note?: string | null;
          partner_id?: string | null;
          player_id?: string;
          registered_by?: string | null;
          seed?: number | null;
          tournament_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tournament_entries_club_id_partner_id_fkey";
            columns: ["club_id", "partner_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "tournament_entries_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "tournament_entries_club_id_tournament_id_fkey";
            columns: ["club_id", "tournament_id"];
            isOneToOne: false;
            referencedRelation: "tournaments";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "tournament_entries_registered_by_fkey";
            columns: ["registered_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      tournament_matches: {
        Row: {
          club_id: string;
          court_id: string | null;
          entry_a: string | null;
          entry_b: string | null;
          games_a: number | null;
          games_b: number | null;
          group_no: number | null;
          id: string;
          next_match_id: string | null;
          next_slot: string | null;
          players_a: string[] | null;
          players_b: string[] | null;
          position: number;
          recorded_at: string | null;
          recorded_by: string | null;
          round: number;
          scheduled_at: string | null;
          sets: Json | null;
          stage: Database["public"]["Enums"]["match_stage"];
          status: Database["public"]["Enums"]["match_status"];
          tournament_id: string;
          winner: string | null;
        };
        ComputedFields: never;
        Insert: {
          club_id: string;
          court_id?: string | null;
          entry_a?: string | null;
          entry_b?: string | null;
          games_a?: number | null;
          games_b?: number | null;
          group_no?: number | null;
          id?: string;
          next_match_id?: string | null;
          next_slot?: string | null;
          players_a?: string[] | null;
          players_b?: string[] | null;
          position: number;
          recorded_at?: string | null;
          recorded_by?: string | null;
          round: number;
          scheduled_at?: string | null;
          sets?: Json | null;
          stage: Database["public"]["Enums"]["match_stage"];
          status?: Database["public"]["Enums"]["match_status"];
          tournament_id: string;
          winner?: string | null;
        };
        Update: {
          club_id?: string;
          court_id?: string | null;
          entry_a?: string | null;
          entry_b?: string | null;
          games_a?: number | null;
          games_b?: number | null;
          group_no?: number | null;
          id?: string;
          next_match_id?: string | null;
          next_slot?: string | null;
          players_a?: string[] | null;
          players_b?: string[] | null;
          position?: number;
          recorded_at?: string | null;
          recorded_by?: string | null;
          round?: number;
          scheduled_at?: string | null;
          sets?: Json | null;
          stage?: Database["public"]["Enums"]["match_stage"];
          status?: Database["public"]["Enums"]["match_status"];
          tournament_id?: string;
          winner?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "tournament_matches_club_id_court_id_fkey";
            columns: ["club_id", "court_id"];
            isOneToOne: false;
            referencedRelation: "courts";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "tournament_matches_club_id_entry_a_fkey";
            columns: ["club_id", "entry_a"];
            isOneToOne: false;
            referencedRelation: "tournament_entries";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "tournament_matches_club_id_entry_b_fkey";
            columns: ["club_id", "entry_b"];
            isOneToOne: false;
            referencedRelation: "tournament_entries";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "tournament_matches_club_id_next_match_id_fkey";
            columns: ["club_id", "next_match_id"];
            isOneToOne: false;
            referencedRelation: "tournament_matches";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "tournament_matches_club_id_tournament_id_fkey";
            columns: ["club_id", "tournament_id"];
            isOneToOne: false;
            referencedRelation: "tournaments";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "tournament_matches_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      tournaments: {
        Row: {
          category_id: string | null;
          club_id: string;
          created_at: string;
          created_by: string | null;
          description: string | null;
          ends_on: string | null;
          entry_fee_cents: number;
          families_can_enter: boolean;
          format: Database["public"]["Enums"]["tournament_format"];
          groups_count: number | null;
          id: string;
          max_entries: number | null;
          name: string;
          play: Database["public"]["Enums"]["tournament_play"];
          points_loss: number;
          points_win: number;
          qualifiers_per_group: number | null;
          registration_closes_at: string | null;
          starts_on: string | null;
          status: Database["public"]["Enums"]["tournament_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          club_id: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          ends_on?: string | null;
          entry_fee_cents?: number;
          families_can_enter?: boolean;
          format: Database["public"]["Enums"]["tournament_format"];
          groups_count?: number | null;
          id?: string;
          max_entries?: number | null;
          name: string;
          play?: Database["public"]["Enums"]["tournament_play"];
          points_loss?: number;
          points_win?: number;
          qualifiers_per_group?: number | null;
          registration_closes_at?: string | null;
          starts_on?: string | null;
          status?: Database["public"]["Enums"]["tournament_status"];
          updated_at?: string;
        };
        Update: {
          category_id?: string | null;
          club_id?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          ends_on?: string | null;
          entry_fee_cents?: number;
          families_can_enter?: boolean;
          format?: Database["public"]["Enums"]["tournament_format"];
          groups_count?: number | null;
          id?: string;
          max_entries?: number | null;
          name?: string;
          play?: Database["public"]["Enums"]["tournament_play"];
          points_loss?: number;
          points_win?: number;
          qualifiers_per_group?: number | null;
          registration_closes_at?: string | null;
          starts_on?: string | null;
          status?: Database["public"]["Enums"]["tournament_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tournaments_club_id_category_id_fkey";
            columns: ["club_id", "category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "tournaments_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tournaments_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      training_schedules: {
        Row: {
          active: boolean;
          club_id: string;
          court_id: string | null;
          created_at: string;
          end_time: string;
          group_id: string;
          id: string;
          start_time: string;
          valid_from: string;
          valid_until: string | null;
          venue_id: string | null;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          club_id: string;
          court_id?: string | null;
          created_at?: string;
          end_time: string;
          group_id: string;
          id?: string;
          start_time: string;
          valid_from?: string;
          valid_until?: string | null;
          venue_id?: string | null;
          weekday: number;
        };
        Update: {
          active?: boolean;
          club_id?: string;
          court_id?: string | null;
          created_at?: string;
          end_time?: string;
          group_id?: string;
          id?: string;
          start_time?: string;
          valid_from?: string;
          valid_until?: string | null;
          venue_id?: string | null;
          weekday?: number;
        };
        Relationships: [
          {
            foreignKeyName: "training_schedules_club_id_court_id_fkey";
            columns: ["club_id", "court_id"];
            isOneToOne: false;
            referencedRelation: "courts";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "training_schedules_club_id_group_id_fkey";
            columns: ["club_id", "group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "training_schedules_club_id_venue_id_fkey";
            columns: ["club_id", "venue_id"];
            isOneToOne: false;
            referencedRelation: "venues";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      training_sessions: {
        Row: {
          cancelled_reason: string | null;
          closure_id: string | null;
          club_id: string;
          coach_member_id: string | null;
          court_id: string | null;
          created_at: string;
          customized: boolean;
          ends_at: string;
          group_id: string;
          id: string;
          notes: string | null;
          schedule_id: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["session_status"];
          updated_at: string;
          venue_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          cancelled_reason?: string | null;
          closure_id?: string | null;
          club_id: string;
          coach_member_id?: string | null;
          court_id?: string | null;
          created_at?: string;
          customized?: boolean;
          ends_at: string;
          group_id: string;
          id?: string;
          notes?: string | null;
          schedule_id?: string | null;
          starts_at: string;
          status?: Database["public"]["Enums"]["session_status"];
          updated_at?: string;
          venue_id?: string | null;
        };
        Update: {
          cancelled_reason?: string | null;
          closure_id?: string | null;
          club_id?: string;
          coach_member_id?: string | null;
          court_id?: string | null;
          created_at?: string;
          customized?: boolean;
          ends_at?: string;
          group_id?: string;
          id?: string;
          notes?: string | null;
          schedule_id?: string | null;
          starts_at?: string;
          status?: Database["public"]["Enums"]["session_status"];
          updated_at?: string;
          venue_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "training_sessions_club_id_closure_id_fkey";
            columns: ["club_id", "closure_id"];
            isOneToOne: false;
            referencedRelation: "club_closures";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "training_sessions_club_id_coach_member_id_fkey";
            columns: ["club_id", "coach_member_id"];
            isOneToOne: false;
            referencedRelation: "club_members";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "training_sessions_club_id_court_id_fkey";
            columns: ["club_id", "court_id"];
            isOneToOne: false;
            referencedRelation: "courts";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "training_sessions_club_id_group_id_fkey";
            columns: ["club_id", "group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "training_sessions_club_id_schedule_id_fkey";
            columns: ["club_id", "schedule_id"];
            isOneToOne: false;
            referencedRelation: "training_schedules";
            referencedColumns: ["club_id", "id"];
          },
          {
            foreignKeyName: "training_sessions_club_id_venue_id_fkey";
            columns: ["club_id", "venue_id"];
            isOneToOne: false;
            referencedRelation: "venues";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      treasury_settings: {
        Row: {
          auto_charges: boolean;
          club_id: string;
          due_day: number;
          iban: string | null;
          large_family_pct: number;
          legal_name: string | null;
          payment_instructions: string | null;
          payment_reminders: boolean;
          season_start_month: number;
          sepa_bic: string | null;
          sepa_creditor_id: string | null;
          sibling_second_pct: number;
          sibling_third_pct: number;
          tax_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          auto_charges?: boolean;
          club_id: string;
          due_day?: number;
          iban?: string | null;
          large_family_pct?: number;
          legal_name?: string | null;
          payment_instructions?: string | null;
          payment_reminders?: boolean;
          season_start_month?: number;
          sepa_bic?: string | null;
          sepa_creditor_id?: string | null;
          sibling_second_pct?: number;
          sibling_third_pct?: number;
          tax_id?: string | null;
          updated_at?: string;
        };
        Update: {
          auto_charges?: boolean;
          club_id?: string;
          due_day?: number;
          iban?: string | null;
          large_family_pct?: number;
          legal_name?: string | null;
          payment_instructions?: string | null;
          payment_reminders?: boolean;
          season_start_month?: number;
          sepa_bic?: string | null;
          sepa_creditor_id?: string | null;
          sibling_second_pct?: number;
          sibling_third_pct?: number;
          tax_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "treasury_settings_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: true;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      trial_requests: {
        Row: {
          birth_year: number | null;
          club_id: string;
          created_at: string;
          email: string;
          group_id: string | null;
          guardian_name: string | null;
          id: string;
          lang: string;
          message: string | null;
          notes: string | null;
          phone: string | null;
          player_name: string;
          status: Database["public"]["Enums"]["trial_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          birth_year?: number | null;
          club_id: string;
          created_at?: string;
          email: string;
          group_id?: string | null;
          guardian_name?: string | null;
          id?: string;
          lang?: string;
          message?: string | null;
          notes?: string | null;
          phone?: string | null;
          player_name: string;
          status?: Database["public"]["Enums"]["trial_status"];
          updated_at?: string;
        };
        Update: {
          birth_year?: number | null;
          club_id?: string;
          created_at?: string;
          email?: string;
          group_id?: string | null;
          guardian_name?: string | null;
          id?: string;
          lang?: string;
          message?: string | null;
          notes?: string | null;
          phone?: string | null;
          player_name?: string;
          status?: Database["public"]["Enums"]["trial_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trial_requests_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trial_requests_club_id_group_id_fkey";
            columns: ["club_id", "group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
      venues: {
        Row: {
          active: boolean;
          address: string | null;
          club_id: string;
          created_at: string;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          address?: string | null;
          club_id: string;
          created_at?: string;
          id?: string;
          name: string;
        };
        Update: {
          active?: boolean;
          address?: string | null;
          club_id?: string;
          created_at?: string;
          id?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "venues_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ];
      };
      vip_leads: {
        Row: {
          city: string;
          club_name: string;
          contact_name: string;
          created_at: string;
          email: string;
          id: string;
          notes: string | null;
          phone: string;
          sport: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          city: string;
          club_name: string;
          contact_name: string;
          created_at?: string;
          email: string;
          id?: string;
          notes?: string | null;
          phone: string;
          sport: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          city?: string;
          club_name?: string;
          contact_name?: string;
          created_at?: string;
          email?: string;
          id?: string;
          notes?: string | null;
          phone?: string;
          sport?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      volcano_chats: {
        Row: {
          club_id: string | null;
          created_at: string;
          id: string;
          messages: NonNullable<Json>;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          club_id?: string | null;
          created_at?: string;
          id?: string;
          messages?: NonNullable<Json>;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          club_id?: string | null;
          created_at?: string;
          id?: string;
          messages?: NonNullable<Json>;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "volcano_chats_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "volcano_chats_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      player_balances: {
        Row: {
          balance_cents: number | null;
          charged_cents: number | null;
          club_id: string | null;
          overdue_charges: number | null;
          paid_cents: number | null;
          player_id: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "charges_club_id_player_id_fkey";
            columns: ["club_id", "player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["club_id", "id"];
          },
        ];
      };
    };
    Functions: {
      accept_institution_invitation: {
        Args: { p_token: string };
        Returns: Json;
      };
      accept_invitation: { Args: { p_token: string }; Returns: string };
      account_deletion_blockers: {
        Args: Record<PropertyKey, never>;
        Returns: {
          club_name: string;
          kind: string;
        }[];
      };
      add_album_photo: {
        Args: {
          p_album: string;
          p_caption?: string;
          p_height: number;
          p_width: number;
        };
        Returns: string;
      };
      add_album_video: {
        Args: { p_album: string; p_caption?: string; p_url: string };
        Returns: string;
      };
      add_poll: {
        Args: {
          p_announcement: string;
          p_anonymous?: boolean;
          p_closes_at?: string;
          p_multiple?: boolean;
          p_options: string[];
          p_question: string;
        };
        Returns: undefined;
      };
      add_trial_player: {
        Args: {
          p_first: string;
          p_last: string;
          p_phone?: string;
          p_session: string;
        };
        Returns: string;
      };
      album_players: {
        Args: { p_album: string };
        Returns: {
          first_name: string;
          has_consent: boolean;
          last_name: string;
          player_id: string;
        }[];
      };
      am_platform_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      announcement_email_recipients: {
        Args: { p_announcement: string };
        Returns: {
          email: string;
          full_name: string;
          user_id: string;
        }[];
      };
      announcement_readers: {
        Args: { p_announcement: string };
        Returns: {
          email: string;
          full_name: string;
          read_at: string;
          user_id: string;
        }[];
      };
      anon_rate_limit: {
        Args: {
          p_bucket: string;
          p_count?: boolean;
          p_max: number;
          p_window: number;
        };
        Returns: boolean;
      };
      approve_registration: {
        Args: { p_group?: string; p_request: string };
        Returns: Json;
      };
      book_court: {
        Args: {
          p_club: string;
          p_court: string;
          p_kind?: Database["public"]["Enums"]["booking_kind"];
          p_minutes: number;
          p_note?: string;
          p_starts: string;
          p_title?: string;
        };
        Returns: string;
      };
      calendar_feed_events: {
        Args: { p_token: string };
        Returns: {
          cancelled: boolean;
          club_name: string;
          ends_at: string;
          location: string;
          starts_at: string;
          timezone: string;
          title: string;
          uid: string;
          updated_at: string;
        }[];
      };
      callup_push_recipients: {
        Args: { p_game: string; p_players: string[] };
        Returns: {
          first_name: string;
          user_id: string;
        }[];
      };
      cancel_booking: { Args: { p_booking: string }; Returns: undefined };
      cancel_sepa_batch: { Args: { p_batch: string }; Returns: undefined };
      clear_result: { Args: { p_match: string }; Returns: undefined };
      close_poll: { Args: { p_announcement: string }; Returns: undefined };
      club_activity: {
        Args: { p_before?: number; p_club: string; p_limit?: number };
        Returns: {
          action: string;
          actor_email: string;
          actor_name: string;
          changed_fields: string[];
          id: number;
          new_value: string;
          occurred_at: string;
          old_value: string;
          permission_key: string;
          role_key: string;
          subject_email: string;
          subject_name: string;
          table_name: string;
        }[];
      };
      club_albums: {
        Args: { p_club: string };
        Returns: {
          can_manage: boolean;
          cover_path: string;
          group_id: string;
          group_name: string;
          hidden: number;
          id: string;
          photos: number;
          taken_on: string;
          title: string;
          videos: number;
        }[];
      };
      club_alerts: {
        Args: { p_club: string };
        Returns: {
          amount: number;
          detail: string;
          happened_on: string;
          kind: string;
          member_id: string;
          name: string;
          player_id: string;
        }[];
      };
      club_charges: {
        Args: { p_club: string; p_from: string; p_to: string };
        Returns: {
          amount_cents: number;
          description: string;
          discount_cents: number;
          discount_reason: string;
          due_on: string;
          fee_plan_id: string;
          id: string;
          kind: Database["public"]["Enums"]["fee_kind"];
          notes: string;
          paid_cents: number;
          period: string;
          player_id: string;
          player_name: string;
          status: Database["public"]["Enums"]["charge_status"];
          voided_reason: string;
        }[];
      };
      club_discount_preview: {
        Args: { p_club: string };
        Returns: {
          family_id: string;
          family_rank: number;
          family_size: number;
          pct: number;
          player_id: string;
          reason: string;
        }[];
      };
      club_evolution: {
        Args: { p_club: string };
        Returns: {
          attended: number;
          billed_cents: number | null;
          collected_cents: number | null;
          expected: number;
          month: string;
          players: number;
        }[];
      };
      club_growth: {
        Args: { p_club: string };
        Returns: {
          active_now: number;
          active_season_start: number;
          joined_month: number;
          joined_season: number;
          left_month: number;
          left_season: number;
          season_start: string;
        }[];
      };
      club_member_detail: {
        Args: { p_club: string; p_user: string };
        Returns: {
          email: string;
          full_name: string;
          joined_at: string;
          last_sign_in_at: string;
          roles: string[];
          status: Database["public"]["Enums"]["member_status"];
          user_id: string;
        }[];
      };
      club_member_list: {
        Args: { p_club: string };
        Returns: {
          created_at: string;
          email: string;
          full_name: string;
          member_id: string;
          role: string;
          status: Database["public"]["Enums"]["member_status"];
          user_id: string;
        }[];
      };
      club_payments: {
        Args: { p_club: string; p_from: string; p_to: string };
        Returns: {
          amount_cents: number;
          charge_id: string;
          description: string;
          id: string;
          method: Database["public"]["Enums"]["payment_method"];
          paid_on: string;
          player_id: string;
          player_name: string;
          receipt_number: number;
          reference: string;
        }[];
      };
      club_permission_matrix: {
        Args: { p_club: string };
        Returns: {
          editable: boolean;
          enabled: boolean;
          is_default: boolean;
          permission_key: string;
          role_key: string;
        }[];
      };
      club_player_list: {
        Args: { p_club: string };
        Returns: {
          birth_date: string;
          category_id: string;
          first_name: string;
          group_ids: string[];
          guardians: number;
          has_account: boolean;
          id: string;
          joined_on: string;
          last_name: string;
          level_id: string;
          status: Database["public"]["Enums"]["player_status"];
        }[];
      };
      club_sessions: {
        Args: { p_club: string; p_from: string; p_to: string };
        Returns: {
          can_manage: boolean;
          can_record: boolean;
          cancelled_reason: string;
          coach_name: string;
          court_name: string;
          ends_at: string;
          group_id: string;
          group_name: string;
          id: string;
          not_coming: number;
          present: number;
          recorded: number;
          roster: number;
          starts_at: string;
          status: Database["public"]["Enums"]["session_status"];
          venue_name: string;
        }[];
      };
      club_slug_available: { Args: { p_slug: string }; Returns: boolean };
      club_staff: {
        Args: { p_club: string };
        Returns: {
          full_name: string;
          member_id: string;
          role: string;
          user_id: string;
        }[];
      };
      club_staff_members: {
        Args: { p_club: string };
        Returns: {
          email: string;
          full_name: string;
          member_id: string;
          role: string;
          user_id: string;
        }[];
      };
      club_subscription: {
        Args: { p_club: string };
        Returns: {
          cancel_at: string;
          has_card: boolean;
          mode: string;
          period_end: string;
          plan_name: string;
          price_cents: number;
          read_only: boolean;
          status: Database["public"]["Enums"]["subscription_status"];
          stripe_customer_id: string;
          trial_ends_at: string;
        }[];
      };
      collect_sepa_batch: {
        Args: { p_batch: string; p_on: string };
        Returns: number;
      };
      court_day: {
        Args: { p_club: string; p_day: string };
        Returns: {
          booker: string;
          booking_id: string;
          court_id: string;
          ends_at: string;
          kind: string;
          label: string;
          mine: boolean;
          starts_at: string;
        }[];
      };
      create_album: {
        Args: {
          p_club: string;
          p_description?: string;
          p_group?: string;
          p_taken_on?: string;
          p_title: string;
        };
        Returns: string;
      };
      create_charges: {
        Args: {
          p_amount: number;
          p_club: string;
          p_description: string;
          p_due: string;
          p_kind: Database["public"]["Enums"]["fee_kind"];
          p_notes?: string;
          p_players: string[];
        };
        Returns: number;
      };
      create_club: {
        Args: {
          p_admin_email: string;
          p_name: string;
          p_plan_key?: string;
          p_slug: string;
          p_sport?: string;
          p_timezone?: string;
        };
        Returns: {
          invitation_token: string;
          new_club_id: string;
        }[];
      };
      create_institution: {
        Args: {
          p_admin_email: string;
          p_kind: string;
          p_name: string;
          p_slug: string;
          p_subsidy_keyword?: string;
        };
        Returns: string;
      };
      create_invitation: {
        Args: {
          p_club: string;
          p_email: string;
          p_player_ids?: string[];
          p_role: string;
        };
        Returns: string;
      };
      create_sepa_batch: {
        Args: {
          p_club: string;
          p_collection_date: string;
          p_due_until: string;
        };
        Returns: string;
      };
      cron_cleanup: { Args: Record<PropertyKey, never>; Returns: number };
      cron_generate_charges: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      cron_generate_sessions: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      cron_payment_reminders: {
        Args: Record<PropertyKey, never>;
        Returns: {
          amount_due_cents: number;
          charge_id: string;
          club_id: string;
          club_name: string;
          description: string;
          due_on: string;
          email: string;
          full_name: string;
          iban: string;
          payment_instructions: string;
          player_name: string;
          slug: string;
          stage: string;
          user_id: string;
        }[];
      };
      cron_training_reminders: {
        Args: { p_now?: string };
        Returns: {
          club_id: string;
          club_name: string;
          email: string;
          ends_at: string;
          full_name: string;
          group_name: string;
          place: string;
          player_id: string;
          player_name: string;
          session_id: string;
          slug: string;
          starts_at: string;
          timezone: string;
          user_id: string;
        }[];
      };
      cron_treasury_digest: {
        Args: Record<PropertyKey, never>;
        Returns: {
          club_id: string;
          club_name: string;
          email: string;
          full_name: string;
          overdue_cents: number;
          overdue_count: number;
          reminders_7d: number;
          slug: string;
          user_id: string;
          week_cents: number;
          week_count: number;
        }[];
      };
      delete_album: { Args: { p_album: string }; Returns: string[] };
      delete_album_item: { Args: { p_item: string }; Returns: string };
      enter_tournament: {
        Args: {
          p_note?: string;
          p_partner?: string;
          p_player: string;
          p_seed?: number;
          p_tournament: string;
        };
        Returns: string;
      };
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json };
      fantasy_my_leagues: {
        Args: Record<PropertyKey, never>;
        Returns: {
          category: string;
          sport: string;
        }[];
      };
      fantasy_player_games: {
        Args: { p_player: string };
        Returns: {
          breakdown: Json;
          closed: boolean;
          game_id: string;
          opponent: string;
          player_position: string;
          score_against: number;
          score_for: number;
          starts_at: string;
        }[];
      };
      fantasy_standings: {
        Args: { p_category: string; p_sport: string };
        Returns: {
          alias: string;
          club: string;
          games: number;
          mine: boolean;
          points: number;
          rank: number;
        }[];
      };
      game_live: {
        Args: { p_game: string };
        Returns: {
          created_at: string;
          id: string;
          kind: string;
          minute: number;
          note: string;
          player: string;
          player_out: string;
          points: number;
          side: string;
        }[];
      };
      generate_charges: {
        Args: { p_club: string; p_day?: string };
        Returns: number;
      };
      generate_monthly_charges: {
        Args: { p_club: string; p_due_day?: number; p_period: string };
        Returns: number;
      };
      generate_sessions: {
        Args: { p_club: string; p_from: string; p_to: string };
        Returns: number;
      };
      institution_clubs: {
        Args: { p_institution: string };
        Returns: {
          club_id: string;
          linked_at: string;
          name: string;
          sport: string;
        }[];
      };
      institution_invite: {
        Args: {
          p_email: string;
          p_institution: string;
          p_role: string;
          p_school?: string;
        };
        Returns: string;
      };
      institution_people: {
        Args: { p_institution: string };
        Returns: {
          email: string;
          full_name: string;
          kind: string;
          role: string;
          row_id: string;
          school_id: string;
          school_name: string;
          user_id: string;
        }[];
      };
      institution_report: {
        Args: { p_from: string; p_institution: string; p_to: string };
        Returns: Json;
      };
      invite_family: {
        Args: {
          p_can_manage?: boolean;
          p_club: string;
          p_email: string;
          p_player: string;
          p_receives_comms?: boolean;
          p_relationship?: Database["public"]["Enums"]["guardian_relationship"];
          p_role: string;
        };
        Returns: string;
      };
      invite_pending_families: {
        Args: { p_club: string; p_dry_run?: boolean; p_limit?: number };
        Returns: {
          email: string;
          player_count: number;
          role: string;
          token: string;
        }[];
      };
      leave_club: { Args: { p_club: string }; Returns: undefined };
      load_sport_categories: { Args: { p_club: string }; Returns: number };
      mark_announcement_read: {
        Args: { p_announcement: string };
        Returns: undefined;
      };
      my_announcements: {
        Args: { p_club: string; p_limit?: number };
        Returns: {
          author_name: string;
          body: string;
          id: string;
          mine: boolean;
          pinned: boolean;
          published_at: string;
          read_at: string;
          title: string;
        }[];
      };
      my_bookings: {
        Args: { p_club: string };
        Returns: {
          can_cancel: boolean;
          court_id: string;
          court_name: string;
          ends_at: string;
          id: string;
          note: string;
          starts_at: string;
          venue_name: string;
        }[];
      };
      my_club_context: { Args: { p_slug: string }; Returns: Json };
      my_clubs: {
        Args: Record<PropertyKey, never>;
        Returns: {
          club_id: string;
          club_status: Database["public"]["Enums"]["club_status"];
          display_name: string;
          logo_path: string;
          primary_color: string;
          roles: string[];
          slug: string;
        }[];
      };
      my_institution_places: {
        Args: Record<PropertyKey, never>;
        Returns: {
          institution_name: string;
          institution_slug: string;
          kind: string;
          role: string;
          school_id: string;
          school_name: string;
        }[];
      };
      my_unread_announcements: { Args: { p_club: string }; Returns: number };
      orphan_club_files: {
        Args: { p_limit?: number };
        Returns: {
          name: string;
        }[];
      };
      orphan_club_photos: {
        Args: { p_limit?: number };
        Returns: {
          name: string;
        }[];
      };
      photo_removal_queue: {
        Args: { p_club: string };
        Returns: {
          album_id: string;
          album_title: string;
          created_at: string;
          item_id: string;
          player_id: string;
          player_name: string;
          reason: string;
          request_id: string;
        }[];
      };
      place_order: {
        Args: {
          p_personalization?: string;
          p_player: string;
          p_product: string;
          p_quantity?: number;
          p_size?: string;
        };
        Returns: string;
      };
      platform_admin_status: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      platform_billing: {
        Args: Record<PropertyKey, never>;
        Returns: {
          club_id: string;
          has_card: boolean;
          mode: string;
          period_end: string;
          read_only: boolean;
          status: Database["public"]["Enums"]["subscription_status"];
          trial_ends_at: string;
        }[];
      };
      platform_clubs: {
        Args: Record<PropertyKey, never>;
        Returns: {
          active_members: number;
          admins: number;
          club_id: string;
          created_at: string;
          modules: string[];
          name: string;
          pending_admin_invites: number;
          plan_key: string;
          players: number;
          slug: string;
          status: Database["public"]["Enums"]["club_status"];
          subscription: Database["public"]["Enums"]["subscription_status"];
          trial_ends_at: string;
        }[];
      };
      platform_institutions: {
        Args: Record<PropertyKey, never>;
        Returns: {
          admins: number;
          clubs: number;
          id: string;
          kind: string;
          name: string;
          pending_invites: number;
          slug: string;
          status: string;
        }[];
      };
      platform_invite_admin: {
        Args: { p_club: string; p_email: string };
        Returns: string;
      };
      platform_set_billing: {
        Args: { p_club: string; p_mode: string; p_trial_ends_at?: string };
        Returns: undefined;
      };
      platform_set_pricing: {
        Args: {
          p_price_cents: number;
          p_signup_open: boolean;
          p_trial_days: number;
        };
        Returns: undefined;
      };
      player_family: {
        Args: { p_club: string; p_player: string };
        Returns: {
          can_manage: boolean;
          email: string;
          expires_at: string;
          full_name: string;
          invitation_id: string;
          kind: string;
          phone: string;
          receives_comms: boolean;
          relationship: Database["public"]["Enums"]["guardian_relationship"];
          role: string;
          user_id: string;
        }[];
      };
      poll_results: {
        Args: { p_announcement: string };
        Returns: {
          audience: number;
          can_manage: boolean;
          can_see: boolean;
          closed: boolean;
          label: string;
          mine: boolean;
          option_id: string;
          position: number;
          voters: number;
          votes: number;
        }[];
      };
      poll_voters: {
        Args: { p_announcement: string };
        Returns: {
          full_name: string;
          option_id: string;
        }[];
      };
      post_announcement: {
        Args: {
          p_body: string;
          p_club: string;
          p_targets: Json;
          p_title: string;
        };
        Returns: string;
      };
      prepare_account_deletion: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      protection_contact: {
        Args: { p_club: string };
        Returns: {
          delegate_name: string;
          email: string;
          has_delegate: boolean;
          phone: string;
        }[];
      };
      protection_handler_emails: {
        Args: { p_request: string };
        Returns: {
          email: string;
          user_id: string;
        }[];
      };
      protection_request_author: {
        Args: { p_request: string };
        Returns: {
          email: string;
          full_name: string;
          phone: string;
        }[];
      };
      purge_registration_requests: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      racket_ranking_matches: {
        Args: { p_club: string };
        Returns: {
          match_id: string;
          names_a: string[];
          names_b: string[];
          play: string;
          played_at: string;
          side_a: string[];
          side_b: string[];
          winner: string;
        }[];
      };
      rate_limit: {
        Args: { p_action: string; p_max: number; p_window: number };
        Returns: boolean;
      };
      record_online_payment: {
        Args: {
          p_account: string;
          p_amount: number;
          p_payment_intent: string;
          p_session: string;
        };
        Returns: string;
      };
      record_result: {
        Args: { p_match: string; p_sets: Json; p_walkover?: string };
        Returns: undefined;
      };
      regenerate_invitation: {
        Args: { p_invitation: string };
        Returns: string;
      };
      register_device: {
        Args: { p_device_hash: string; p_label: string };
        Returns: string;
      };
      registration_form: { Args: { p_slug: string }; Returns: Json };
      reject_registration: { Args: { p_request: string }; Returns: undefined };
      remove_member: {
        Args: { p_club: string; p_user: string };
        Returns: undefined;
      };
      renew_player_card: { Args: { p_player: string }; Returns: number };
      reopen_charge: { Args: { p_charge: string }; Returns: undefined };
      request_photo_removal: {
        Args: { p_item: string; p_player: string; p_reason?: string };
        Returns: undefined;
      };
      reset_role_permissions: {
        Args: { p_club: string; p_role: string };
        Returns: undefined;
      };
      restore_album_item: { Args: { p_item: string }; Returns: undefined };
      return_sepa_item: {
        Args: { p_batch: string; p_charge: string };
        Returns: undefined;
      };
      revoke_sepa_mandate: { Args: { p_mandate: string }; Returns: undefined };
      rotate_calendar_feed: { Args: { p_club: string }; Returns: string };
      rsvp_by_link: {
        Args: {
          p_player: string;
          p_response: Database["public"]["Enums"]["rsvp_response"];
          p_session: string;
          p_user: string;
        };
        Returns: undefined;
      };
      rsvp_link_info: {
        Args: { p_player: string; p_session: string; p_user: string };
        Returns: {
          allowed: boolean;
          club_name: string;
          group_name: string;
          is_open: boolean;
          player_name: string;
          response: Database["public"]["Enums"]["rsvp_response"];
          slug: string;
          starts_at: string;
          timezone: string;
        }[];
      };
      save_draw: {
        Args: { p_groups?: Json; p_matches: Json; p_tournament: string };
        Returns: number;
      };
      save_sepa_mandate: {
        Args: {
          p_debtor_name: string;
          p_iban: string;
          p_player: string;
          p_reference?: string;
          p_signed_on?: string;
        };
        Returns: string;
      };
      save_session: {
        Args: {
          p_club: string;
          p_coach?: string;
          p_court?: string;
          p_day: string;
          p_end: string;
          p_group: string;
          p_notes?: string;
          p_session: string;
          p_start: string;
          p_venue?: string;
        };
        Returns: string;
      };
      season_report: {
        Args: { p_club: string; p_from: string; p_to: string };
        Returns: Json;
      };
      session_push_recipients: {
        Args: { p_session: string };
        Returns: {
          user_id: string;
        }[];
      };
      session_roster: {
        Args: { p_session: string };
        Returns: {
          attendance: Database["public"]["Enums"]["attendance_status"];
          first_name: string;
          last_name: string;
          notes: string;
          player_id: string;
          rsvp: Database["public"]["Enums"]["rsvp_response"];
          trial: boolean;
        }[];
      };
      set_club_module: {
        Args: { p_club: string; p_enabled: boolean; p_module: string };
        Returns: undefined;
      };
      set_club_status: {
        Args: {
          p_club: string;
          p_status: Database["public"]["Enums"]["club_status"];
        };
        Returns: undefined;
      };
      set_club_white_label: {
        Args: { p_club: string; p_enabled: boolean };
        Returns: undefined;
      };
      set_member_roles: {
        Args: { p_club: string; p_roles: string[]; p_user: string };
        Returns: undefined;
      };
      set_member_status: {
        Args: {
          p_club: string;
          p_status: Database["public"]["Enums"]["member_status"];
          p_user: string;
        };
        Returns: undefined;
      };
      set_order_status: {
        Args: { p_order: string; p_status: string };
        Returns: undefined;
      };
      set_photo_tags: {
        Args: { p_item: string; p_players: string[] };
        Returns: undefined;
      };
      set_role_permission: {
        Args: {
          p_club: string;
          p_enabled: boolean;
          p_permission: string;
          p_role: string;
        };
        Returns: undefined;
      };
      set_tournament_status: {
        Args: {
          p_status: Database["public"]["Enums"]["tournament_status"];
          p_tournament: string;
        };
        Returns: undefined;
      };
      shop_supplier_list: {
        Args: { p_club: string };
        Returns: {
          orders: number;
          personalization: string;
          product_id: string;
          product_name: string;
          quantity: number;
          size: string;
        }[];
      };
      signup_club: {
        Args: {
          p_name: string;
          p_slug: string;
          p_sport: string;
          p_timezone?: string;
        };
        Returns: string;
      };
      sticker_album: {
        Args: { p_player: string };
        Returns: {
          card_id: string;
          club_id: string;
          color: string;
          copies: number;
          kind: string;
          logo_path: string;
          photo_path: string;
          player_id: string;
          rarity: string;
          subtitle: string;
          title: string;
        }[];
      };
      sticker_open_pack: { Args: { p_player: string }; Returns: string };
      submit_registration: {
        Args: {
          p_applicant: string;
          p_birth_date: string;
          p_consent_image: boolean;
          p_consent_travel: boolean;
          p_consent_version: string;
          p_contact_email: string;
          p_contact_name: string;
          p_contact_phone: string;
          p_first_name: string;
          p_group: string;
          p_ip_hash: string;
          p_lang: string;
          p_last_name: string;
          p_message: string;
          p_municipality: string;
          p_relationship: Database["public"]["Enums"]["guardian_relationship"];
          p_sex: string;
          p_slug: string;
        };
        Returns: string;
      };
      submit_trial_request: {
        Args: {
          p_birth_year: number;
          p_email: string;
          p_group: string;
          p_guardian_name: string;
          p_ip_hash: string;
          p_lang: string;
          p_message: string;
          p_phone: string;
          p_player_name: string;
          p_slug: string;
        };
        Returns: {
          request_id: string;
          waitlisted: boolean;
        }[];
      };
      submit_vip_lead: {
        Args: {
          p_city: string;
          p_club_name: string;
          p_contact_name: string;
          p_email: string;
          p_ip_hash: string;
          p_phone: string;
          p_sport: string;
        };
        Returns: string;
      };
      touch_session: { Args: Record<PropertyKey, never>; Returns: string };
      tournament_entry_list: {
        Args: { p_tournament: string };
        Returns: {
          group_no: number;
          id: string;
          mine: boolean;
          note: string;
          partner_id: string;
          partner_name: string;
          player_id: string;
          player_name: string;
          seed: number;
        }[];
      };
      treasury_debtors: {
        Args: { p_club: string };
        Returns: {
          charges: number;
          oldest_due: string;
          overdue_cents: number;
          player_id: string;
          player_name: string;
        }[];
      };
      treasury_summary: {
        Args: { p_club: string; p_from: string; p_to: string };
        Returns: {
          collected_cents: number;
          due_cents: number;
          due_paid_cents: number;
          overdue_cents: number;
          overdue_players: number;
          payments: number;
        }[];
      };
      unavailable_players: {
        Args: { p_club: string };
        Returns: {
          player_id: string;
          until: string;
        }[];
      };
      update_album: {
        Args: {
          p_album: string;
          p_description?: string;
          p_taken_on: string;
          p_title: string;
        };
        Returns: undefined;
      };
      update_entry: {
        Args: {
          p_entry: string;
          p_group?: number;
          p_partner: string;
          p_seed: number;
        };
        Returns: undefined;
      };
      verify_player_card: {
        Args: { p_player: string; p_version: number };
        Returns: Json;
      };
      void_charge: {
        Args: {
          p_charge: string;
          p_reason?: string;
          p_status: Database["public"]["Enums"]["charge_status"];
        };
        Returns: undefined;
      };
      vote_poll: {
        Args: { p_announcement: string; p_options: string[] };
        Returns: undefined;
      };
      withdraw_entry: { Args: { p_entry: string }; Returns: undefined };
    };
    Enums: {
      announcement_target_kind: "club" | "role" | "group" | "player";
      attendance_status: "present" | "absent" | "excused" | "late";
      booking_kind: "member" | "club" | "block";
      booking_status: "confirmed" | "cancelled";
      charge_status:
        | "pending"
        | "partially_paid"
        | "paid"
        | "waived"
        | "cancelled";
      club_status: "trial" | "active" | "suspended" | "archived";
      consent_kind:
        | "data_processing"
        | "image_rights"
        | "communications"
        | "travel"
        | "health"
        | "stickers";
      consent_method: "app" | "paper" | "online";
      fee_kind:
        | "membership_fee"
        | "license"
        | "competition_entry"
        | "one_off"
        | "other";
      fee_periodicity: "monthly" | "quarterly" | "yearly" | "one_off";
      game_status: "scheduled" | "played" | "cancelled";
      guardian_relationship: "mother" | "father" | "legal_guardian" | "other";
      match_stage: "knockout" | "group" | "league" | "americano";
      match_status: "pending" | "played" | "walkover" | "bye";
      member_status: "active" | "suspended";
      payment_method:
        | "cash"
        | "bank_transfer"
        | "card_external"
        | "online"
        | "other"
        | "direct_debit";
      player_status: "trial" | "active" | "inactive" | "left";
      rsvp_response: "yes" | "no";
      session_status: "scheduled" | "cancelled" | "completed";
      sponsor_tier: "main" | "gold" | "partner";
      subscription_status: "trialing" | "active" | "past_due" | "canceled";
      tournament_format:
        | "knockout"
        | "league"
        | "groups_knockout"
        | "americano";
      tournament_play: "singles" | "doubles";
      tournament_status:
        | "draft"
        | "registration"
        | "in_progress"
        | "finished"
        | "cancelled";
      trial_status:
        | "new"
        | "contacted"
        | "trial_scheduled"
        | "joined"
        | "waitlist"
        | "declined";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      announcement_target_kind: ["club", "role", "group", "player"],
      attendance_status: ["present", "absent", "excused", "late"],
      booking_kind: ["member", "club", "block"],
      booking_status: ["confirmed", "cancelled"],
      charge_status: [
        "pending",
        "partially_paid",
        "paid",
        "waived",
        "cancelled",
      ],
      club_status: ["trial", "active", "suspended", "archived"],
      consent_kind: [
        "data_processing",
        "image_rights",
        "communications",
        "travel",
        "health",
        "stickers",
      ],
      consent_method: ["app", "paper", "online"],
      fee_kind: [
        "membership_fee",
        "license",
        "competition_entry",
        "one_off",
        "other",
      ],
      fee_periodicity: ["monthly", "quarterly", "yearly", "one_off"],
      game_status: ["scheduled", "played", "cancelled"],
      guardian_relationship: ["mother", "father", "legal_guardian", "other"],
      match_stage: ["knockout", "group", "league", "americano"],
      match_status: ["pending", "played", "walkover", "bye"],
      member_status: ["active", "suspended"],
      payment_method: [
        "cash",
        "bank_transfer",
        "card_external",
        "online",
        "other",
        "direct_debit",
      ],
      player_status: ["trial", "active", "inactive", "left"],
      rsvp_response: ["yes", "no"],
      session_status: ["scheduled", "cancelled", "completed"],
      sponsor_tier: ["main", "gold", "partner"],
      subscription_status: ["trialing", "active", "past_due", "canceled"],
      tournament_format: ["knockout", "league", "groups_knockout", "americano"],
      tournament_play: ["singles", "doubles"],
      tournament_status: [
        "draft",
        "registration",
        "in_progress",
        "finished",
        "cancelled",
      ],
      trial_status: [
        "new",
        "contacted",
        "trial_scheduled",
        "joined",
        "waitlist",
        "declined",
      ],
    },
  },
} as const;

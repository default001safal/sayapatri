// Generated from supabase/migrations by supabase/tests/gen-types.mjs. Don't edit by hand:
// change a migration, then run `npm run types` in supabase/tests.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: { PostgrestVersion: '12' };
  public: {
    Tables: {
      audit_log: {
        Row: {
          id: number;
          actor: string | null;
          action: string;
          target_table: string;
          target_id: string;
          detail: Json;
          at: string;
        };
        Insert: {
          id?: number;
          actor?: string | null;
          action: string;
          target_table: string;
          target_id: string;
          detail?: Json;
          at?: string;
        };
        Update: {
          id?: number;
          actor?: string | null;
          action?: string;
          target_table?: string;
          target_id?: string;
          detail?: Json;
          at?: string;
        };
        Relationships: [];
      };
      blueprints: {
        Row: {
          id: string;
          created_at: string;
          updated_at: string;
          contact: string;
          phone: string | null;
          email: string | null;
          name: string;
          person: string | null;
          category: Database['public']['Enums']['category'];
          more_categories: Database['public']['Enums']['category'][];
          city: string;
          more_cities: string[];
          ceremonies: Database['public']['Enums']['event_kind'][];
          from_price: number | null;
          price_unit: string | null;
          capacity: number | null;
          team_size: string | null;
          years: string | null;
          work_from: string[];
          instagram: string | null;
          facebook: string | null;
          plan_interest: string | null;
          note: string | null;
          source: string | null;
          reserved_no: number | null;
          vendor_id: string | null;
        };
        Insert: {
          id?: string;
          created_at?: string;
          updated_at?: string;
          contact: string;
          phone?: string | null;
          email?: string | null;
          name: string;
          person?: string | null;
          category: Database['public']['Enums']['category'];
          more_categories?: Database['public']['Enums']['category'][];
          city: string;
          more_cities?: string[];
          ceremonies?: Database['public']['Enums']['event_kind'][];
          from_price?: number | null;
          price_unit?: string | null;
          capacity?: number | null;
          team_size?: string | null;
          years?: string | null;
          work_from?: string[];
          instagram?: string | null;
          facebook?: string | null;
          plan_interest?: string | null;
          note?: string | null;
          source?: string | null;
          reserved_no?: number | null;
          vendor_id?: string | null;
        };
        Update: {
          id?: string;
          created_at?: string;
          updated_at?: string;
          contact?: string;
          phone?: string | null;
          email?: string | null;
          name?: string;
          person?: string | null;
          category?: Database['public']['Enums']['category'];
          more_categories?: Database['public']['Enums']['category'][];
          city?: string;
          more_cities?: string[];
          ceremonies?: Database['public']['Enums']['event_kind'][];
          from_price?: number | null;
          price_unit?: string | null;
          capacity?: number | null;
          team_size?: string | null;
          years?: string | null;
          work_from?: string[];
          instagram?: string | null;
          facebook?: string | null;
          plan_interest?: string | null;
          note?: string | null;
          source?: string | null;
          reserved_no?: number | null;
          vendor_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'blueprints_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      bookings: {
        Row: {
          id: string;
          request_id: string;
          amount: number;
          advance: number;
          advance_paid_at: string | null;
          confirmed_at: string;
          updated_at: string;
          confirmed_by: string | null;
        };
        Insert: {
          id?: string;
          request_id: string;
          amount: number;
          advance?: number;
          advance_paid_at?: string | null;
          confirmed_at?: string;
          updated_at?: string;
          confirmed_by?: string | null;
        };
        Update: {
          id?: string;
          request_id?: string;
          amount?: number;
          advance?: number;
          advance_paid_at?: string | null;
          confirmed_at?: string;
          updated_at?: string;
          confirmed_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'bookings_confirmed_by_fkey';
            columns: ['confirmed_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bookings_request_id_fkey';
            columns: ['request_id'];
            isOneToOne: true;
            referencedRelation: 'requests';
            referencedColumns: ['id'];
          },
        ];
      };
      celebrations: {
        Row: {
          id: string;
          wedding_id: string;
          kind: string;
          country: string;
          city: string;
          date_bs: string | null;
          date_ad: string | null;
          guests: number | null;
          sort: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          wedding_id: string;
          kind?: string;
          country?: string;
          city: string;
          date_bs?: string | null;
          date_ad?: string | null;
          guests?: number | null;
          sort?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          wedding_id?: string;
          kind?: string;
          country?: string;
          city?: string;
          date_bs?: string | null;
          date_ad?: string | null;
          guests?: number | null;
          sort?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'celebrations_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      claim_attempts: {
        Row: {
          user_id: string;
          at: string;
        };
        Insert: {
          user_id: string;
          at?: string;
        };
        Update: {
          user_id?: string;
          at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'claim_attempts_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      devices: {
        Row: {
          token: string;
          user_id: string;
          platform: string | null;
          app: string;
          created_at: string;
          last_seen: string;
        };
        Insert: {
          token: string;
          user_id: string;
          platform?: string | null;
          app?: string;
          created_at?: string;
          last_seen?: string;
        };
        Update: {
          token?: string;
          user_id?: string;
          platform?: string | null;
          app?: string;
          created_at?: string;
          last_seen?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'devices_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      dropouts: {
        Row: {
          request_id: string;
          vendor_id: string;
          reported_by: string | null;
          note: string | null;
          created_at: string;
        };
        Insert: {
          request_id: string;
          vendor_id: string;
          reported_by?: string | null;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          request_id?: string;
          vendor_id?: string;
          reported_by?: string | null;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'dropouts_request_id_fkey';
            columns: ['request_id'];
            isOneToOne: true;
            referencedRelation: 'requests';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'dropouts_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      events: {
        Row: {
          id: number;
          at: string;
          user_id: string | null;
          device: string;
          app: string;
          name: string;
          props: Json;
        };
        Insert: {
          id?: number;
          at?: string;
          user_id?: string | null;
          device: string;
          app: string;
          name: string;
          props?: Json;
        };
        Update: {
          id?: number;
          at?: string;
          user_id?: string | null;
          device?: string;
          app?: string;
          name?: string;
          props?: Json;
        };
        Relationships: [
          {
            foreignKeyName: 'events_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      family_ballots: {
        Row: {
          vote_id: string;
          user_id: string;
          choice: string;
          at: string;
        };
        Insert: {
          vote_id: string;
          user_id: string;
          choice: string;
          at?: string;
        };
        Update: {
          vote_id?: string;
          user_id?: string;
          choice?: string;
          at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'family_ballots_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'family_ballots_vote_id_fkey';
            columns: ['vote_id'];
            isOneToOne: false;
            referencedRelation: 'family_votes';
            referencedColumns: ['id'];
          },
        ];
      };
      family_messages: {
        Row: {
          id: string;
          wedding_id: string;
          author_id: string | null;
          author_name: string | null;
          kind: string;
          body: string | null;
          vendor_id: string | null;
          vote_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          wedding_id: string;
          author_id?: string | null;
          author_name?: string | null;
          kind?: string;
          body?: string | null;
          vendor_id?: string | null;
          vote_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          wedding_id?: string;
          author_id?: string | null;
          author_name?: string | null;
          kind?: string;
          body?: string | null;
          vendor_id?: string | null;
          vote_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'family_messages_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'family_messages_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'family_messages_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      family_votes: {
        Row: {
          id: string;
          wedding_id: string;
          question: string;
          vendor_id: string | null;
          ends_at: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          wedding_id: string;
          question: string;
          vendor_id?: string | null;
          ends_at: string;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          wedding_id?: string;
          question?: string;
          vendor_id?: string | null;
          ends_at?: string;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'family_votes_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'family_votes_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'family_votes_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      feedback: {
        Row: {
          id: string;
          at: string;
          user_id: string | null;
          app: string;
          kind: string;
          body: string | null;
          done_at: string | null;
          done_by: string | null;
        };
        Insert: {
          id?: string;
          at?: string;
          user_id?: string | null;
          app: string;
          kind: string;
          body?: string | null;
          done_at?: string | null;
          done_by?: string | null;
        };
        Update: {
          id?: string;
          at?: string;
          user_id?: string | null;
          app?: string;
          kind?: string;
          body?: string | null;
          done_at?: string | null;
          done_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'feedback_done_by_fkey';
            columns: ['done_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'feedback_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      fx_rates: {
        Row: {
          currency: string;
          npr: number;
          updated_at: string;
          source: string | null;
        };
        Insert: {
          currency: string;
          npr: number;
          updated_at?: string;
          source?: string | null;
        };
        Update: {
          currency?: string;
          npr?: number;
          updated_at?: string;
          source?: string | null;
        };
        Relationships: [];
      };
      invitations: {
        Row: {
          id: string;
          wedding_id: string;
          slug: string;
          title: string;
          hosts: string | null;
          date_bs: string | null;
          date_ad: string | null;
          time_text: string | null;
          venue: string | null;
          map_url: string | null;
          schedule: Json;
          message: string | null;
          credits: boolean;
          published: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          wedding_id: string;
          slug?: string;
          title: string;
          hosts?: string | null;
          date_bs?: string | null;
          date_ad?: string | null;
          time_text?: string | null;
          venue?: string | null;
          map_url?: string | null;
          schedule?: Json;
          message?: string | null;
          credits?: boolean;
          published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          wedding_id?: string;
          slug?: string;
          title?: string;
          hosts?: string | null;
          date_bs?: string | null;
          date_ad?: string | null;
          time_text?: string | null;
          venue?: string | null;
          map_url?: string | null;
          schedule?: Json;
          message?: string | null;
          credits?: boolean;
          published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'invitations_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: true;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      join_requests: {
        Row: {
          id: string;
          wedding_id: string;
          invite_id: string | null;
          user_id: string;
          name: string;
          phone: string | null;
          created_at: string;
          decided_at: string | null;
          approved: boolean | null;
          decided_by: string | null;
        };
        Insert: {
          id?: string;
          wedding_id: string;
          invite_id?: string | null;
          user_id: string;
          name: string;
          phone?: string | null;
          created_at?: string;
          decided_at?: string | null;
          approved?: boolean | null;
          decided_by?: string | null;
        };
        Update: {
          id?: string;
          wedding_id?: string;
          invite_id?: string | null;
          user_id?: string;
          name?: string;
          phone?: string | null;
          created_at?: string;
          decided_at?: string | null;
          approved?: boolean | null;
          decided_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'join_requests_decided_by_fkey';
            columns: ['decided_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'join_requests_invite_id_fkey';
            columns: ['invite_id'];
            isOneToOne: false;
            referencedRelation: 'wedding_invites';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'join_requests_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'join_requests_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      lagan_dates: {
        Row: {
          wedding_id: string;
          date_bs: string;
          date_ad: string;
        };
        Insert: {
          wedding_id: string;
          date_bs: string;
          date_ad: string;
        };
        Update: {
          wedding_id?: string;
          date_bs?: string;
          date_ad?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'lagan_dates_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      launch: {
        Row: {
          id: number;
          vendors_open: string;
          couples_open: string;
          founding_cap: number;
          founding_until: string;
          founding_pro_price: number;
          pro_price: number;
          premium_price: number;
          updated_at: string;
          business_price: number;
          space_price: number;
          branch_price: number;
          category_price: number;
          site_url: string;
        };
        Insert: {
          id?: number;
          vendors_open: string;
          couples_open: string;
          founding_cap: number;
          founding_until: string;
          founding_pro_price: number;
          pro_price: number;
          premium_price: number;
          updated_at?: string;
          business_price?: number;
          space_price?: number;
          branch_price?: number;
          category_price?: number;
          site_url?: string;
        };
        Update: {
          id?: number;
          vendors_open?: string;
          couples_open?: string;
          founding_cap?: number;
          founding_until?: string;
          founding_pro_price?: number;
          pro_price?: number;
          premium_price?: number;
          updated_at?: string;
          business_price?: number;
          space_price?: number;
          branch_price?: number;
          category_price?: number;
          site_url?: string;
        };
        Relationships: [];
      };
      launch_list: {
        Row: {
          id: number;
          at: string;
          contact: string;
          city: string | null;
          app: string;
          ceremony: Database['public']['Enums']['event_kind'] | null;
          month: string | null;
        };
        Insert: {
          id?: number;
          at?: string;
          contact: string;
          city?: string | null;
          app?: string;
          ceremony?: Database['public']['Enums']['event_kind'] | null;
          month?: string | null;
        };
        Update: {
          id?: number;
          at?: string;
          contact?: string;
          city?: string | null;
          app?: string;
          ceremony?: Database['public']['Enums']['event_kind'] | null;
          month?: string | null;
        };
        Relationships: [];
      };
      link_asks: {
        Row: {
          id: string;
          vendor_id: string;
          created_at: string;
          name: string;
          contact: string;
          date_bs: string | null;
          guests: number | null;
          kind: Database['public']['Enums']['event_kind'] | null;
          note: string | null;
          status: string;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          created_at?: string;
          name: string;
          contact: string;
          date_bs?: string | null;
          guests?: number | null;
          kind?: Database['public']['Enums']['event_kind'] | null;
          note?: string | null;
          status?: string;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          created_at?: string;
          name?: string;
          contact?: string;
          date_bs?: string | null;
          guests?: number | null;
          kind?: Database['public']['Enums']['event_kind'] | null;
          note?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'link_asks_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      mala_runs: {
        Row: {
          id: string;
          user_id: string;
          wedding_id: string | null;
          mala_id: string | null;
          prompt: string | null;
          model: string | null;
          source: string;
          ok: boolean;
          error: string | null;
          prompt_tokens: number | null;
          completion_tokens: number | null;
          latency_ms: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          wedding_id?: string | null;
          mala_id?: string | null;
          prompt?: string | null;
          model?: string | null;
          source?: string;
          ok?: boolean;
          error?: string | null;
          prompt_tokens?: number | null;
          completion_tokens?: number | null;
          latency_ms?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          wedding_id?: string | null;
          mala_id?: string | null;
          prompt?: string | null;
          model?: string | null;
          source?: string;
          ok?: boolean;
          error?: string | null;
          prompt_tokens?: number | null;
          completion_tokens?: number | null;
          latency_ms?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'mala_runs_mala_id_fkey';
            columns: ['mala_id'];
            isOneToOne: false;
            referencedRelation: 'malas';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'mala_runs_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'mala_runs_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      malas: {
        Row: {
          id: string;
          wedding_id: string;
          title: string;
          prompt: string | null;
          date_bs: string;
          vendor_ids: string[];
          request: Json;
          status: Database['public']['Enums']['mala_status'];
          created_at: string;
          reply: string | null;
          total: number | null;
          items: Json;
          updated_at: string;
          currency: string;
          celebration_id: string | null;
        };
        Insert: {
          id?: string;
          wedding_id: string;
          title: string;
          prompt?: string | null;
          date_bs: string;
          vendor_ids?: string[];
          request?: Json;
          status?: Database['public']['Enums']['mala_status'];
          created_at?: string;
          reply?: string | null;
          total?: number | null;
          items?: Json;
          updated_at?: string;
          currency?: string;
          celebration_id?: string | null;
        };
        Update: {
          id?: string;
          wedding_id?: string;
          title?: string;
          prompt?: string | null;
          date_bs?: string;
          vendor_ids?: string[];
          request?: Json;
          status?: Database['public']['Enums']['mala_status'];
          created_at?: string;
          reply?: string | null;
          total?: number | null;
          items?: Json;
          updated_at?: string;
          currency?: string;
          celebration_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'malas_celebration_id_fkey';
            columns: ['celebration_id'];
            isOneToOne: false;
            referencedRelation: 'celebrations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'malas_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      messages: {
        Row: {
          id: string;
          request_id: string;
          sender_id: string | null;
          body: string;
          created_at: string;
          read_at: string | null;
        };
        Insert: {
          id?: string;
          request_id: string;
          sender_id?: string | null;
          body: string;
          created_at?: string;
          read_at?: string | null;
        };
        Update: {
          id?: string;
          request_id?: string;
          sender_id?: string | null;
          body?: string;
          created_at?: string;
          read_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'messages_request_id_fkey';
            columns: ['request_id'];
            isOneToOne: false;
            referencedRelation: 'requests';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'messages_sender_id_fkey';
            columns: ['sender_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          kind: string;
          title: string;
          body: string;
          data: Json;
          push: boolean;
          created_at: string;
          read_at: string | null;
          sent_at: string | null;
          attempts: number;
          error: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          kind: string;
          title: string;
          body: string;
          data?: Json;
          push?: boolean;
          created_at?: string;
          read_at?: string | null;
          sent_at?: string | null;
          attempts?: number;
          error?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          kind?: string;
          title?: string;
          body?: string;
          data?: Json;
          push?: boolean;
          created_at?: string;
          read_at?: string | null;
          sent_at?: string | null;
          attempts?: number;
          error?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      payments: {
        Row: {
          id: string;
          booking_id: string;
          request_id: string;
          wedding_id: string;
          vendor_id: string;
          payer_id: string | null;
          purpose: string;
          amount: number;
          currency: string;
          provider: Database['public']['Enums']['payment_provider'];
          status: Database['public']['Enums']['payment_status'];
          test: boolean;
          provider_ref: string | null;
          provider_txn: string | null;
          detail: Json | null;
          created_at: string;
          updated_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          booking_id: string;
          request_id: string;
          wedding_id: string;
          vendor_id: string;
          payer_id?: string | null;
          purpose?: string;
          amount: number;
          currency?: string;
          provider: Database['public']['Enums']['payment_provider'];
          status?: Database['public']['Enums']['payment_status'];
          test?: boolean;
          provider_ref?: string | null;
          provider_txn?: string | null;
          detail?: Json | null;
          created_at?: string;
          updated_at?: string;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          booking_id?: string;
          request_id?: string;
          wedding_id?: string;
          vendor_id?: string;
          payer_id?: string | null;
          purpose?: string;
          amount?: number;
          currency?: string;
          provider?: Database['public']['Enums']['payment_provider'];
          status?: Database['public']['Enums']['payment_status'];
          test?: boolean;
          provider_ref?: string | null;
          provider_txn?: string | null;
          detail?: Json | null;
          created_at?: string;
          updated_at?: string;
          completed_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'payments_booking_id_fkey';
            columns: ['booking_id'];
            isOneToOne: true;
            referencedRelation: 'bookings';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_payer_id_fkey';
            columns: ['payer_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_request_id_fkey';
            columns: ['request_id'];
            isOneToOne: false;
            referencedRelation: 'requests';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      payouts: {
        Row: {
          id: string;
          vendor_id: string;
          payment_id: string | null;
          amount: number;
          note: string | null;
          paid_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          payment_id?: string | null;
          amount: number;
          note?: string | null;
          paid_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          payment_id?: string | null;
          amount?: number;
          note?: string | null;
          paid_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'payouts_payment_id_fkey';
            columns: ['payment_id'];
            isOneToOne: false;
            referencedRelation: 'payments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payouts_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      plan_limits: {
        Row: {
          plan: Database['public']['Enums']['vendor_plan'];
          photos: number | null;
          packages: number | null;
          categories: number;
          spaces: number;
          branches: number;
          logins: number;
        };
        Insert: {
          plan: Database['public']['Enums']['vendor_plan'];
          photos?: number | null;
          packages?: number | null;
          categories: number;
          spaces: number;
          branches: number;
          logins: number;
        };
        Update: {
          plan?: Database['public']['Enums']['vendor_plan'];
          photos?: number | null;
          packages?: number | null;
          categories?: number;
          spaces?: number;
          branches?: number;
          logins?: number;
        };
        Relationships: [];
      };
      preview_codes: {
        Row: {
          code: string;
          label: string | null;
          created_at: string;
        };
        Insert: {
          code: string;
          label?: string | null;
          created_at?: string;
        };
        Update: {
          code?: string;
          label?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          role: Database['public']['Enums']['app_role'];
          full_name: string | null;
          phone: string | null;
          lang: string;
          notify_replies: boolean;
          notify_mala: boolean;
          notify_saait: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          role?: Database['public']['Enums']['app_role'];
          full_name?: string | null;
          phone?: string | null;
          lang?: string;
          notify_replies?: boolean;
          notify_mala?: boolean;
          notify_saait?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          role?: Database['public']['Enums']['app_role'];
          full_name?: string | null;
          phone?: string | null;
          lang?: string;
          notify_replies?: boolean;
          notify_mala?: boolean;
          notify_saait?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      reminders: {
        Row: {
          id: string;
          owner_id: string;
          kind: string;
          name: string;
          bs_month: number;
          bs_day: number;
          dates: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          kind: string;
          name: string;
          bs_month: number;
          bs_day: number;
          dates?: string[];
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          kind?: string;
          name?: string;
          bs_month?: number;
          bs_day?: number;
          dates?: string[];
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reminders_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      requests: {
        Row: {
          id: string;
          wedding_id: string;
          vendor_id: string;
          mala_id: string | null;
          source: string | null;
          date_bs: string;
          guests: number;
          status: Database['public']['Enums']['request_status'];
          visit_at: string | null;
          quote_amount: number | null;
          created_at: string;
          updated_at: string;
          package_id: string | null;
          quote: Json | null;
          hold_until: string | null;
          hold_reminded_at: string | null;
          celebration_id: string | null;
          asked_by: string | null;
          vendor_nudged_at: string | null;
          family_nudged_at: string | null;
        };
        Insert: {
          id?: string;
          wedding_id: string;
          vendor_id: string;
          mala_id?: string | null;
          source?: string | null;
          date_bs: string;
          guests: number;
          status?: Database['public']['Enums']['request_status'];
          visit_at?: string | null;
          quote_amount?: number | null;
          created_at?: string;
          updated_at?: string;
          package_id?: string | null;
          quote?: Json | null;
          hold_until?: string | null;
          hold_reminded_at?: string | null;
          celebration_id?: string | null;
          asked_by?: string | null;
          vendor_nudged_at?: string | null;
          family_nudged_at?: string | null;
        };
        Update: {
          id?: string;
          wedding_id?: string;
          vendor_id?: string;
          mala_id?: string | null;
          source?: string | null;
          date_bs?: string;
          guests?: number;
          status?: Database['public']['Enums']['request_status'];
          visit_at?: string | null;
          quote_amount?: number | null;
          created_at?: string;
          updated_at?: string;
          package_id?: string | null;
          quote?: Json | null;
          hold_until?: string | null;
          hold_reminded_at?: string | null;
          celebration_id?: string | null;
          asked_by?: string | null;
          vendor_nudged_at?: string | null;
          family_nudged_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'requests_asked_by_fkey';
            columns: ['asked_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'requests_celebration_id_fkey';
            columns: ['celebration_id'];
            isOneToOne: false;
            referencedRelation: 'celebrations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'requests_mala_id_fkey';
            columns: ['mala_id'];
            isOneToOne: false;
            referencedRelation: 'malas';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'requests_package_id_fkey';
            columns: ['package_id'];
            isOneToOne: false;
            referencedRelation: 'vendor_packages';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'requests_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'requests_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      reviews: {
        Row: {
          id: string;
          request_id: string;
          vendor_id: string;
          author_id: string | null;
          author_name: string;
          wedding_month: string | null;
          rating: number;
          body: string | null;
          reply: string | null;
          replied_at: string | null;
          hidden: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          request_id: string;
          vendor_id: string;
          author_id?: string | null;
          author_name: string;
          wedding_month?: string | null;
          rating: number;
          body?: string | null;
          reply?: string | null;
          replied_at?: string | null;
          hidden?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          request_id?: string;
          vendor_id?: string;
          author_id?: string | null;
          author_name?: string;
          wedding_month?: string | null;
          rating?: number;
          body?: string | null;
          reply?: string | null;
          replied_at?: string | null;
          hidden?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reviews_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reviews_request_id_fkey';
            columns: ['request_id'];
            isOneToOne: true;
            referencedRelation: 'requests';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reviews_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      rsvps: {
        Row: {
          id: string;
          invitation_id: string;
          name: string;
          contact: string;
          guests: number;
          coming: boolean;
          note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          invitation_id: string;
          name: string;
          contact: string;
          guests?: number;
          coming?: boolean;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          invitation_id?: string;
          name?: string;
          contact?: string;
          guests?: number;
          coming?: boolean;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'rsvps_invitation_id_fkey';
            columns: ['invitation_id'];
            isOneToOne: false;
            referencedRelation: 'invitations';
            referencedColumns: ['id'];
          },
        ];
      };
      saait: {
        Row: {
          date_bs: string;
          date_ad: string;
          lagan: Database['public']['Enums']['lagan_time'];
          source: string;
        };
        Insert: {
          date_bs: string;
          date_ad: string;
          lagan: Database['public']['Enums']['lagan_time'];
          source?: string;
        };
        Update: {
          date_bs?: string;
          date_ad?: string;
          lagan?: Database['public']['Enums']['lagan_time'];
          source?: string;
        };
        Relationships: [];
      };
      saait_days: {
        Row: {
          date_bs: string;
          date_ad: string;
        };
        Insert: {
          date_bs: string;
          date_ad: string;
        };
        Update: {
          date_bs?: string;
          date_ad?: string;
        };
        Relationships: [];
      };
      shortlist: {
        Row: {
          wedding_id: string;
          vendor_id: string;
          created_at: string;
          added_by: string | null;
        };
        Insert: {
          wedding_id: string;
          vendor_id: string;
          created_at?: string;
          added_by?: string | null;
        };
        Update: {
          wedding_id?: string;
          vendor_id?: string;
          created_at?: string;
          added_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'shortlist_added_by_fkey';
            columns: ['added_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'shortlist_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'shortlist_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      space_availability: {
        Row: {
          space_id: string;
          date_bs: string;
          date_ad: string;
          status: Database['public']['Enums']['availability'];
          note: string | null;
        };
        Insert: {
          space_id: string;
          date_bs: string;
          date_ad: string;
          status?: Database['public']['Enums']['availability'];
          note?: string | null;
        };
        Update: {
          space_id?: string;
          date_bs?: string;
          date_ad?: string;
          status?: Database['public']['Enums']['availability'];
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'space_availability_space_id_fkey';
            columns: ['space_id'];
            isOneToOne: false;
            referencedRelation: 'vendor_spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      team_invites: {
        Row: {
          code: string;
          vendor_id: string;
          created_by: string | null;
          created_at: string;
          expires_at: string;
          used_by: string | null;
          used_at: string | null;
        };
        Insert: {
          code: string;
          vendor_id: string;
          created_by?: string | null;
          created_at?: string;
          expires_at?: string;
          used_by?: string | null;
          used_at?: string | null;
        };
        Update: {
          code?: string;
          vendor_id?: string;
          created_by?: string | null;
          created_at?: string;
          expires_at?: string;
          used_by?: string | null;
          used_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'team_invites_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      testers: {
        Row: {
          user_id: string;
          code: string | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          code?: string | null;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          code?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      vendor_asks: {
        Row: {
          id: string;
          vendor_id: string;
          wedding_id: string;
          date_bs: string | null;
          guests: number | null;
          note: string | null;
          status: string;
          asked_by: string | null;
          created_at: string;
          sent_at: string | null;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          wedding_id: string;
          date_bs?: string | null;
          guests?: number | null;
          note?: string | null;
          status?: string;
          asked_by?: string | null;
          created_at?: string;
          sent_at?: string | null;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          wedding_id?: string;
          date_bs?: string | null;
          guests?: number | null;
          note?: string | null;
          status?: string;
          asked_by?: string | null;
          created_at?: string;
          sent_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'vendor_asks_asked_by_fkey';
            columns: ['asked_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vendor_asks_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vendor_asks_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      vendor_availability: {
        Row: {
          vendor_id: string;
          date_bs: string;
          date_ad: string;
          status: Database['public']['Enums']['availability'];
          updated_at: string;
          note: string | null;
          source: string;
        };
        Insert: {
          vendor_id: string;
          date_bs: string;
          date_ad: string;
          status?: Database['public']['Enums']['availability'];
          updated_at?: string;
          note?: string | null;
          source?: string;
        };
        Update: {
          vendor_id?: string;
          date_bs?: string;
          date_ad?: string;
          status?: Database['public']['Enums']['availability'];
          updated_at?: string;
          note?: string | null;
          source?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'vendor_availability_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      vendor_branches: {
        Row: {
          id: string;
          vendor_id: string;
          area: string;
          place: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          area: string;
          place?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          area?: string;
          place?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'vendor_branches_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      vendor_categories: {
        Row: {
          vendor_id: string;
          category: Database['public']['Enums']['category'];
          created_at: string;
        };
        Insert: {
          vendor_id: string;
          category: Database['public']['Enums']['category'];
          created_at?: string;
        };
        Update: {
          vendor_id?: string;
          category?: Database['public']['Enums']['category'];
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'vendor_categories_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      vendor_invites: {
        Row: {
          code: string;
          vendor_id: string;
          note: string | null;
          created_by: string | null;
          created_at: string;
          expires_at: string;
          claimed_by: string | null;
          claimed_at: string | null;
        };
        Insert: {
          code: string;
          vendor_id: string;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
          expires_at?: string;
          claimed_by?: string | null;
          claimed_at?: string | null;
        };
        Update: {
          code?: string;
          vendor_id?: string;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
          expires_at?: string;
          claimed_by?: string | null;
          claimed_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'vendor_invites_claimed_by_fkey';
            columns: ['claimed_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vendor_invites_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vendor_invites_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: true;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      vendor_members: {
        Row: {
          vendor_id: string;
          user_id: string;
          added_at: string;
          added_by: string | null;
        };
        Insert: {
          vendor_id: string;
          user_id: string;
          added_at?: string;
          added_by?: string | null;
        };
        Update: {
          vendor_id?: string;
          user_id?: string;
          added_at?: string;
          added_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'vendor_members_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      vendor_packages: {
        Row: {
          id: string;
          vendor_id: string;
          name: string;
          price: number;
          unit: string;
          includes: string[];
          popular: boolean;
          sort: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          name: string;
          price: number;
          unit?: string;
          includes?: string[];
          popular?: boolean;
          sort?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          name?: string;
          price?: number;
          unit?: string;
          includes?: string[];
          popular?: boolean;
          sort?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'vendor_packages_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: true;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      vendor_partners: {
        Row: {
          vendor_id: string;
          partner_id: string;
          created_at: string;
        };
        Insert: {
          vendor_id: string;
          partner_id: string;
          created_at?: string;
        };
        Update: {
          vendor_id?: string;
          partner_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'vendor_partners_partner_id_fkey';
            columns: ['partner_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vendor_partners_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      vendor_photos: {
        Row: {
          id: string;
          vendor_id: string;
          storage_path: string;
          caption: string | null;
          sort: number;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          storage_path: string;
          caption?: string | null;
          sort?: number;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          storage_path?: string;
          caption?: string | null;
          sort?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'vendor_photos_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      vendor_prices: {
        Row: {
          id: string;
          vendor_id: string;
          label: string;
          amount: number;
          unit: string | null;
          sort: number;
          updated_at: string;
          note: string | null;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          label: string;
          amount: number;
          unit?: string | null;
          sort?: number;
          updated_at?: string;
          note?: string | null;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          label?: string;
          amount?: number;
          unit?: string | null;
          sort?: number;
          updated_at?: string;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'vendor_prices_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      vendor_reports: {
        Row: {
          id: string;
          vendor_id: string;
          reporter: string | null;
          reason: string;
          note: string | null;
          created_at: string;
          handled_at: string | null;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          reporter?: string | null;
          reason: string;
          note?: string | null;
          created_at?: string;
          handled_at?: string | null;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          reporter?: string | null;
          reason?: string;
          note?: string | null;
          created_at?: string;
          handled_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'vendor_reports_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      vendor_spaces: {
        Row: {
          id: string;
          vendor_id: string;
          name: string;
          capacity: number | null;
          sort: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          name: string;
          capacity?: number | null;
          sort?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          name?: string;
          capacity?: number | null;
          sort?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'vendor_spaces_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: false;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      vendor_verifications: {
        Row: {
          vendor_id: string;
          status: Database['public']['Enums']['verification_status'];
          instagram: string | null;
          facebook: string | null;
          tiktok: string | null;
          website: string | null;
          past_work: Json;
          registration_no: string | null;
          document_paths: string[];
          reviewer_note: string | null;
          badge_month: string | null;
          submitted_at: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          updated_at: string;
        };
        Insert: {
          vendor_id: string;
          status?: Database['public']['Enums']['verification_status'];
          instagram?: string | null;
          facebook?: string | null;
          tiktok?: string | null;
          website?: string | null;
          past_work?: Json;
          registration_no?: string | null;
          document_paths?: string[];
          reviewer_note?: string | null;
          badge_month?: string | null;
          submitted_at?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          updated_at?: string;
        };
        Update: {
          vendor_id?: string;
          status?: Database['public']['Enums']['verification_status'];
          instagram?: string | null;
          facebook?: string | null;
          tiktok?: string | null;
          website?: string | null;
          past_work?: Json;
          registration_no?: string | null;
          document_paths?: string[];
          reviewer_note?: string | null;
          badge_month?: string | null;
          submitted_at?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'vendor_verifications_reviewed_by_fkey';
            columns: ['reviewed_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vendor_verifications_vendor_id_fkey';
            columns: ['vendor_id'];
            isOneToOne: true;
            referencedRelation: 'vendors';
            referencedColumns: ['id'];
          },
        ];
      };
      vendors: {
        Row: {
          id: string;
          owner_id: string | null;
          slug: string;
          name: string;
          category: Database['public']['Enums']['category'];
          area: string;
          place: string | null;
          kind: string | null;
          capacity: number | null;
          about: string | null;
          film: string | null;
          verified_in: string | null;
          published: boolean;
          reply_minutes: number | null;
          created_at: string;
          updated_at: string;
          search: string | null;
          country: string;
          currency: string;
          reach: string;
          ships_abroad: boolean;
          languages: string[];
          archived_at: string | null;
          archived_reason: string | null;
          rating: number | null;
          review_count: number;
          events: Database['public']['Enums']['event_kind'][];
          listed_by: Database['public']['Enums']['listing_source'];
          contact_phone: string | null;
          contact_handle: string | null;
          claimed: boolean | null;
          asks: number;
          plan: Database['public']['Enums']['vendor_plan'];
          plan_until: string | null;
          founding_no: number | null;
          extra_spaces: number;
          extra_branches: number;
          extra_categories: number;
          calendar_updated_at: string | null;
        };
        Insert: {
          id?: string;
          owner_id?: string | null;
          slug: string;
          name: string;
          category: Database['public']['Enums']['category'];
          area: string;
          place?: string | null;
          kind?: string | null;
          capacity?: number | null;
          about?: string | null;
          film?: string | null;
          verified_in?: string | null;
          published?: boolean;
          reply_minutes?: number | null;
          created_at?: string;
          updated_at?: string;
          search?: never;
          country?: string;
          currency?: string;
          reach?: string;
          ships_abroad?: boolean;
          languages?: string[];
          archived_at?: string | null;
          archived_reason?: string | null;
          rating?: number | null;
          review_count?: number;
          events?: Database['public']['Enums']['event_kind'][];
          listed_by?: Database['public']['Enums']['listing_source'];
          contact_phone?: string | null;
          contact_handle?: string | null;
          claimed?: never;
          asks?: number;
          plan?: Database['public']['Enums']['vendor_plan'];
          plan_until?: string | null;
          founding_no?: number | null;
          extra_spaces?: number;
          extra_branches?: number;
          extra_categories?: number;
          calendar_updated_at?: string | null;
        };
        Update: {
          id?: string;
          owner_id?: string | null;
          slug?: string;
          name?: string;
          category?: Database['public']['Enums']['category'];
          area?: string;
          place?: string | null;
          kind?: string | null;
          capacity?: number | null;
          about?: string | null;
          film?: string | null;
          verified_in?: string | null;
          published?: boolean;
          reply_minutes?: number | null;
          created_at?: string;
          updated_at?: string;
          search?: never;
          country?: string;
          currency?: string;
          reach?: string;
          ships_abroad?: boolean;
          languages?: string[];
          archived_at?: string | null;
          archived_reason?: string | null;
          rating?: number | null;
          review_count?: number;
          events?: Database['public']['Enums']['event_kind'][];
          listed_by?: Database['public']['Enums']['listing_source'];
          contact_phone?: string | null;
          contact_handle?: string | null;
          claimed?: never;
          asks?: number;
          plan?: Database['public']['Enums']['vendor_plan'];
          plan_until?: string | null;
          founding_no?: number | null;
          extra_spaces?: number;
          extra_branches?: number;
          extra_categories?: number;
          calendar_updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'vendors_currency_fkey';
            columns: ['currency'];
            isOneToOne: false;
            referencedRelation: 'fx_rates';
            referencedColumns: ['currency'];
          },
          {
            foreignKeyName: 'vendors_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      wedding_invites: {
        Row: {
          id: string;
          wedding_id: string;
          code: string;
          name: string;
          relation: string | null;
          side: string | null;
          access: string;
          sees_money: boolean;
          phone: string | null;
          created_by: string | null;
          created_at: string;
          expires_at: string;
          used_by: string | null;
          used_at: string | null;
          cancelled_at: string | null;
        };
        Insert: {
          id?: string;
          wedding_id: string;
          code: string;
          name: string;
          relation?: string | null;
          side?: string | null;
          access?: string;
          sees_money?: boolean;
          phone?: string | null;
          created_by?: string | null;
          created_at?: string;
          expires_at?: string;
          used_by?: string | null;
          used_at?: string | null;
          cancelled_at?: string | null;
        };
        Update: {
          id?: string;
          wedding_id?: string;
          code?: string;
          name?: string;
          relation?: string | null;
          side?: string | null;
          access?: string;
          sees_money?: boolean;
          phone?: string | null;
          created_by?: string | null;
          created_at?: string;
          expires_at?: string;
          used_by?: string | null;
          used_at?: string | null;
          cancelled_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'wedding_invites_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wedding_invites_used_by_fkey';
            columns: ['used_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wedding_invites_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      wedding_members: {
        Row: {
          wedding_id: string;
          user_id: string;
          relation: string | null;
          name: string | null;
          side: string | null;
          access: string;
          sees_money: boolean;
          jobs: Database['public']['Enums']['category'][];
          notify: string;
          invited_by: string | null;
          joined_at: string;
        };
        Insert: {
          wedding_id: string;
          user_id: string;
          relation?: string | null;
          name?: string | null;
          side?: string | null;
          access?: string;
          sees_money?: boolean;
          jobs?: Database['public']['Enums']['category'][];
          notify?: string;
          invited_by?: string | null;
          joined_at?: string;
        };
        Update: {
          wedding_id?: string;
          user_id?: string;
          relation?: string | null;
          name?: string | null;
          side?: string | null;
          access?: string;
          sees_money?: boolean;
          jobs?: Database['public']['Enums']['category'][];
          notify?: string;
          invited_by?: string | null;
          joined_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'wedding_members_invited_by_fkey';
            columns: ['invited_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wedding_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wedding_members_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      weddings: {
        Row: {
          id: string;
          owner_id: string;
          planner_role: string;
          bride_name: string | null;
          groom_name: string | null;
          city: string;
          abroad: boolean;
          lives_in: string | null;
          guests: number;
          budget: string;
          needs: Database['public']['Enums']['category'][];
          created_at: string;
          updated_at: string;
          plan: string;
          lives_country: string | null;
          lives_city: string | null;
          kind: Database['public']['Enums']['event_kind'];
          title: string | null;
          subject_name: string | null;
        };
        Insert: {
          id?: string;
          owner_id: string;
          planner_role?: string;
          bride_name?: string | null;
          groom_name?: string | null;
          city?: string;
          abroad?: boolean;
          lives_in?: string | null;
          guests?: number;
          budget?: string;
          needs?: Database['public']['Enums']['category'][];
          created_at?: string;
          updated_at?: string;
          plan?: string;
          lives_country?: string | null;
          lives_city?: string | null;
          kind?: Database['public']['Enums']['event_kind'];
          title?: string | null;
          subject_name?: string | null;
        };
        Update: {
          id?: string;
          owner_id?: string;
          planner_role?: string;
          bride_name?: string | null;
          groom_name?: string | null;
          city?: string;
          abroad?: boolean;
          lives_in?: string | null;
          guests?: number;
          budget?: string;
          needs?: Database['public']['Enums']['category'][];
          created_at?: string;
          updated_at?: string;
          plan?: string;
          lives_country?: string | null;
          lives_city?: string | null;
          kind?: Database['public']['Enums']['event_kind'];
          title?: string | null;
          subject_name?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'weddings_owner_id_fkey';
            columns: ['owner_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      admin_add_listing: { Args: { p_name: string; p_category: Database['public']['Enums']['category']; p_area: string; p_place?: string; p_country?: string; p_note?: string; p_contact?: string }; Returns: { vendor_id: string | null; code: string | null }[] };
      admin_invite: { Args: { p_vendor: string; p_note?: string }; Returns: string };
      archive_vendor: { Args: { p_vendor: string; p_reason: string }; Returns: undefined };
      ask_from_link: { Args: { p_slug: string; p_name: string; p_contact: string; p_date_bs?: string; p_guests?: number; p_kind?: string; p_note?: string }; Returns: string };
      ask_sent: { Args: { p_ask: string }; Returns: undefined };
      ask_vendor: { Args: { p_vendor: string; p_wedding: string; p_date?: string; p_guests?: number; p_note?: string }; Returns: number };
      booking_payment: { Args: { p_request: string }; Returns: { booking_id: string | null; amount: number | null; advance: number | null; currency: string | null; paid_at: string | null; paid_with: string | null; payable: boolean | null }[] };
      bs_label: { Args: { p_date_bs: string }; Returns: string };
      can_plan: { Args: { w: string }; Returns: boolean };
      can_see_request: { Args: { req: string }; Returns: boolean };
      can_write_request: { Args: { req: string }; Returns: boolean };
      cancel_invite: { Args: { p_invite: string }; Returns: undefined };
      cancel_request: { Args: { p_request: string }; Returns: Database['public']['Tables']['requests']['Row'] };
      cast_vote: { Args: { p_vote: string; p_choice: string }; Returns: undefined };
      category_from_word: { Args: { w: string }; Returns: Database['public']['Enums']['category'] };
      category_health: { Args: Record<PropertyKey, never>; Returns: { city: string | null; category: string | null; claimed: number | null; live: number | null }[] };
      claim_vendor: { Args: { p_code: string }; Returns: string };
      confirm_booking: { Args: { p_request: string; p_amount?: number }; Returns: Database['public']['Tables']['bookings']['Row'] };
      confirm_calendar: { Args: Record<PropertyKey, never>; Returns: string };
      create_invite: { Args: { p_wedding: string; p_name: string; p_relation?: string; p_side?: string; p_access?: string; p_sees_money?: boolean; p_phone?: string }; Returns: Database['public']['Tables']['wedding_invites']['Row'] };
      decide_join: { Args: { p_request: string; p_approve: boolean }; Returns: undefined };
      decline_listing: { Args: { p_code: string }; Returns: boolean };
      decline_request: { Args: { p_request: string }; Returns: Database['public']['Tables']['requests']['Row'] };
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: undefined };
      demand_near_me: { Args: Record<PropertyKey, never>; Returns: { ceremony: string | null; month: string | null; families: number | null }[] };
      ensure_my_profile: { Args: Record<PropertyKey, never>; Returns: Database['public']['Tables']['profiles']['Row'] };
      event_title: { Args: { w: string }; Returns: string };
      extra_shown: { Args: { v: string; kind: string; at: string; key: string }; Returns: boolean };
      feedback_done: { Args: { p_id: string }; Returns: undefined };
      feedback_inbox: { Args: Record<PropertyKey, never>; Returns: { id: string | null; at: string | null; app: string | null; kind: string | null; body: string | null; name: string | null; phone: string | null }[] };
      founding_left: { Args: Record<PropertyKey, never>; Returns: number };
      funnel: { Args: { p_app?: string; p_since?: string; p_until?: string }; Returns: { step: number | null; name: string | null; devices: number | null; of_first: number | null }[] };
      hide_review: { Args: { p_review: string; p_hidden?: boolean }; Returns: undefined };
      hold_date: { Args: { p_request: string; p_days?: number }; Returns: Database['public']['Tables']['requests']['Row'] };
      invitation: { Args: { p_slug: string }; Returns: Json };
      invite_teammate: { Args: Record<PropertyKey, never>; Returns: string };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_couple: { Args: { w: string }; Returns: boolean };
      is_tester: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_vendor_owner: { Args: { v: string }; Returns: boolean };
      is_wedding_member: { Args: { w: string }; Returns: boolean };
      join_team: { Args: { p_code: string }; Returns: string };
      leave_review: { Args: { p_request: string; p_rating: number; p_body?: string }; Returns: Database['public']['Tables']['reviews']['Row'] };
      leave_wedding: { Args: { p_wedding: string }; Returns: undefined };
      link_days: { Args: { p_slug: string; p_count?: number }; Returns: { date_bs: string | null; date_ad: string | null; free: boolean | null }[] };
      mala_candidates: { Args: { p_wedding: string; p_date_bs: string; p_per_category?: number; p_celebration?: string }; Returns: Json };
      mark_advance_paid: { Args: { p_request: string; p_method?: Database['public']['Enums']['payment_provider'] }; Returns: Database['public']['Tables']['bookings']['Row'] };
      my_asks: { Args: Record<PropertyKey, never>; Returns: { id: string | null; date_bs: string | null; guests: number | null; note: string | null; created_at: string | null; kind: Database['public']['Enums']['event_kind'] | null; city: string | null }[] };
      my_blueprint: { Args: Record<PropertyKey, never>; Returns: Json };
      my_day_notes: { Args: Record<PropertyKey, never>; Returns: { date_bs: string | null; space_id: string | null; note: string | null }[] };
      my_requests: { Args: Record<PropertyKey, never>; Returns: { id: string | null; vendor_id: string | null; date_bs: string | null; guests: number | null; status: Database['public']['Enums']['request_status'] | null; source: string | null; package_id: string | null; quote: Json | null; quote_amount: number | null; hold_until: string | null; visit_at: string | null; created_at: string | null; updated_at: string | null; bride_name: string | null; groom_name: string | null; planner_role: string | null; city: string | null; abroad: boolean | null; lives_in: string | null; budget: string | null; plan: string | null; lives_city: string | null; celebration_kind: string | null; celebration_country: string | null; celebration_city: string | null; event_kind: string | null; subject_name: string | null; event_title: string | null }[] };
      my_team: { Args: Record<PropertyKey, never>; Returns: { user_id: string | null; name: string | null; phone_end: string | null; is_owner: boolean | null; is_me: boolean | null; active: boolean | null; added_at: string | null }[] };
      my_vendor_id: { Args: Record<PropertyKey, never>; Returns: string };
      my_vendor_stats: { Args: { p_days?: number }; Returns: { views: number | null; saves: number | null; requests: number | null; replied: number | null; booked: number | null }[] };
      open_asks: { Args: Record<PropertyKey, never>; Returns: { ask_id: string | null; asked_at: string | null; vendor_id: string | null; business: string | null; category: Database['public']['Enums']['category'] | null; area: string | null; contact_phone: string | null; contact_handle: string | null; code: string | null; date_bs: string | null; guests: number | null; note: string | null; asks_so_far: number | null }[] };
      open_invites: { Args: Record<PropertyKey, never>; Returns: { code: string | null; vendor_id: string | null; vendor_name: string | null; category: Database['public']['Enums']['category'] | null; area: string | null; country: string | null; note: string | null; created_at: string | null; expires_at: string | null }[] };
      owns_vendor: { Args: { v: string }; Returns: boolean };
      prelaunch_stats: { Args: Record<PropertyKey, never>; Returns: Json };
      preview_invite: { Args: { p_code: string }; Returns: { result: string | null; bride_name: string | null; groom_name: string | null; city: string | null; dates: string[] | null; invite_name: string | null; relation: string | null; side: string | null; access: string | null; sees_money: boolean | null; for_me: boolean | null }[] };
      redeem_invite: { Args: { p_code: string }; Returns: { result: string | null; wedding: string | null; invite_name: string | null }[] };
      remove_member: { Args: { p_wedding: string; p_user: string }; Returns: undefined };
      remove_teammate: { Args: { p_user: string }; Returns: undefined };
      replacements: { Args: { p_request: string }; Returns: { id: string | null; name: string | null; category: string | null; area: string | null; rating: number | null; review_count: number | null; verified_in: string | null }[] };
      reply_to_review: { Args: { p_review: string; p_reply: string }; Returns: Database['public']['Tables']['reviews']['Row'] };
      report_vendor: { Args: { p_vendor: string; p_reason: string; p_note?: string }; Returns: undefined };
      resend_invite: { Args: { p_invite: string }; Returns: Database['public']['Tables']['wedding_invites']['Row'] };
      review_queue: { Args: Record<PropertyKey, never>; Returns: { vendor_id: string | null; vendor_name: string | null; category: Database['public']['Enums']['category'] | null; area: string | null; country: string | null; owner_phone: string | null; status: Database['public']['Enums']['verification_status'] | null; instagram: string | null; facebook: string | null; tiktok: string | null; website: string | null; past_work: Json | null; registration_no: string | null; document_paths: string[] | null; reviewer_note: string | null; submitted_at: string | null; photos: number | null; packages: number | null }[] };
      review_vendor: { Args: { p_vendor: string; p_decision: Database['public']['Enums']['verification_status']; p_note?: string; p_badge?: string }; Returns: Database['public']['Tables']['vendor_verifications']['Row'] };
      rsvp: { Args: { p_slug: string; p_name: string; p_contact: string; p_guests: number; p_coming: boolean; p_note?: string }; Returns: undefined };
      search_vendors: { Args: { p_query?: string; p_category?: Database['public']['Enums']['category']; p_dates?: string[]; p_guests?: number; p_area?: string; p_limit?: number; p_country?: string; p_city?: string; p_ships?: boolean }; Returns: { id: string | null; slug: string | null; name: string | null; category: Database['public']['Enums']['category'] | null; area: string | null; place: string | null; kind: string | null; capacity: number | null; verified_in: string | null; film: string | null; reply_minutes: number | null; from_amount: number | null; free_dates: string[] | null; free_count: number | null; cover_path: string | null; country: string | null; currency: string | null; reach: string | null; ships_abroad: boolean | null; languages: string[] | null }[] };
      sees_money: { Args: { w: string }; Returns: boolean };
      send_quote: { Args: { p_request: string; p_quote: Json }; Returns: Database['public']['Tables']['requests']['Row'] };
      set_my_notify: { Args: { p_wedding: string; p_notify: string }; Returns: undefined };
      set_visit: { Args: { p_request: string; p_at: string }; Returns: Database['public']['Tables']['requests']['Row'] };
      start_payment: { Args: { p_request: string; p_provider: Database['public']['Enums']['payment_provider']; p_test?: boolean }; Returns: Database['public']['Tables']['payments']['Row'] };
      start_vote: { Args: { p_wedding: string; p_question: string; p_vendor?: string; p_hours?: number }; Returns: Database['public']['Tables']['family_votes']['Row'] };
      submit_blueprint: { Args: { p: Json }; Returns: Json };
      try_uuid: { Args: { t: string }; Returns: string };
      under_plan: { Args: { v: string; what: string; p_sort: number; key: string }; Returns: boolean };
      unlock_preview: { Args: { p_code: string }; Returns: boolean };
      update_member: { Args: { p_wedding: string; p_user: string; p_access?: string; p_sees_money?: boolean; p_side?: string; p_name?: string; p_jobs?: Database['public']['Enums']['category'][] }; Returns: undefined };
      vendor_allowance: { Args: { v: string }; Returns: { plan: Database['public']['Enums']['vendor_plan'] | null; photos: number | null; packages: number | null; categories: number | null; spaces: number | null; branches: number | null; logins: number | null }[] };
      vendor_dropped_out: { Args: { p_request: string; p_note?: string }; Returns: number };
      vendor_free_on: { Args: { p_vendor: string; p_date_bs: string }; Returns: boolean };
      vendor_from_amount: { Args: { p_vendor: string; p_guests: number }; Returns: number };
      vendor_visible: { Args: { v: string }; Returns: boolean };
      wedding_budget: { Args: { w: string }; Returns: string };
      word_describes: { Args: { w: string }; Returns: boolean };
    };
    Enums: {
      app_role: 'couple' | 'vendor' | 'admin';
      availability: 'free' | 'booked' | 'pending';
      category: 'venue' | 'photo' | 'makeup' | 'mehendi' | 'catering' | 'decor' | 'pandit' | 'band' | 'planner' | 'astrologer' | 'mandap' | 'flowers' | 'bridal_wear' | 'groom_wear' | 'jewellery' | 'cards' | 'video_invites' | 'gifts' | 'dj' | 'singers' | 'choreography' | 'emcee' | 'sweets' | 'photo_booth' | 'transport' | 'stays' | 'reels';
      event_kind: 'pasni' | 'bratabandha' | 'wedding' | 'housewarming' | 'birthday' | 'puja' | 'rites' | 'other';
      lagan_time: 'day' | 'night' | 'both';
      listing_source: 'self' | 'scouted' | 'sample';
      mala_status: 'draft' | 'saved' | 'sent';
      payment_provider: 'khalti' | 'esewa' | 'cash' | 'bank';
      payment_status: 'initiated' | 'pending' | 'completed' | 'failed' | 'refunded';
      request_status: 'waiting' | 'replied' | 'held' | 'booked' | 'declined' | 'cancelled';
      vendor_plan: 'free' | 'pro' | 'premium' | 'business';
      verification_status: 'draft' | 'submitted' | 'needs_more' | 'approved' | 'rejected';
    };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicSchema = Database['public'];
export type Tables<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Row'];
export type TablesInsert<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Update'];
export type Enums<T extends keyof PublicSchema['Enums']> = PublicSchema['Enums'][T];
export type Rpc<T extends keyof PublicSchema['Functions']> = PublicSchema['Functions'][T];

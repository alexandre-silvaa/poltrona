export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      appointments: {
        Row: {
          created_at: string;
          customer_id: string;
          id: string;
          owner_id: string;
          session_date: string;
          slot_date: string | null;
          start_time: string;
          status: string;
          updated_at: string;
          weekly_slot_id: string | null;
        };
        Insert: {
          created_at?: string;
          customer_id: string;
          id?: string;
          owner_id?: string;
          session_date: string;
          slot_date?: string | null;
          start_time: string;
          status?: string;
          updated_at?: string;
          weekly_slot_id?: string | null;
        };
        Update: {
          created_at?: string;
          customer_id?: string;
          id?: string;
          owner_id?: string;
          session_date?: string;
          slot_date?: string | null;
          start_time?: string;
          status?: string;
          updated_at?: string;
          weekly_slot_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "appointments_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_weekly_slot_id_fkey";
            columns: ["weekly_slot_id"];
            isOneToOne: false;
            referencedRelation: "weekly_slots";
            referencedColumns: ["id"];
          },
        ];
      };
      backup_status: {
        Row: {
          last_backup_at: string;
          owner_id: string;
        };
        Insert: {
          last_backup_at: string;
          owner_id?: string;
        };
        Update: {
          last_backup_at?: string;
          owner_id?: string;
        };
        Relationships: [];
      };
      billing_plans: {
        Row: {
          amount: number;
          amount_mode: string;
          created_at: string;
          customer_id: string;
          end_date: string | null;
          id: string;
          is_active: boolean;
          occurrences_per_month: number | null;
          owner_id: string;
          start_date: string;
          type: string;
          updated_at: string;
        };
        Insert: {
          amount: number;
          amount_mode: string;
          created_at?: string;
          customer_id: string;
          end_date?: string | null;
          id?: string;
          is_active?: boolean;
          occurrences_per_month?: number | null;
          owner_id?: string;
          start_date: string;
          type: string;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          amount_mode?: string;
          created_at?: string;
          customer_id?: string;
          end_date?: string | null;
          id?: string;
          is_active?: boolean;
          occurrences_per_month?: number | null;
          owner_id?: string;
          start_date?: string;
          type?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "billing_plans_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_anamneses: {
        Row: {
          customer_id: string;
          created_at: string;
          finished_at: string | null;
          owner_id: string;
          saved_at: string;
          sealed: string;
          version: number;
        };
        Insert: {
          customer_id: string;
          created_at?: string;
          finished_at?: string | null;
          owner_id?: string;
          saved_at?: string;
          sealed: string;
          version?: number;
        };
        Update: {
          customer_id?: string;
          created_at?: string;
          finished_at?: string | null;
          owner_id?: string;
          saved_at?: string;
          sealed?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "customer_anamneses_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: true;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          owner_id: string;
          sealed: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          owner_id?: string;
          sealed: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          owner_id?: string;
          sealed?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          amount: number;
          billing_plan_id: string | null;
          created_at: string;
          customer_id: string;
          due_date: string;
          id: string;
          owner_id: string;
          paid_at: string | null;
          payment_method: string | null;
          reference_month: string | null;
          sealed: string | null;
          sequence: number | null;
          status: string;
          updated_at: string;
        };
        Insert: {
          amount: number;
          billing_plan_id?: string | null;
          created_at?: string;
          customer_id: string;
          due_date: string;
          id?: string;
          owner_id?: string;
          paid_at?: string | null;
          payment_method?: string | null;
          reference_month?: string | null;
          sealed?: string | null;
          sequence?: number | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          billing_plan_id?: string | null;
          created_at?: string;
          customer_id?: string;
          due_date?: string;
          id?: string;
          owner_id?: string;
          paid_at?: string | null;
          payment_method?: string | null;
          reference_month?: string | null;
          sealed?: string | null;
          sequence?: number | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_billing_plan_id_fkey";
            columns: ["billing_plan_id"];
            isOneToOne: false;
            referencedRelation: "billing_plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
        ];
      };
      professional_profiles: {
        Row: {
          owner_id: string;
          sealed: string;
        };
        Insert: {
          owner_id?: string;
          sealed: string;
        };
        Update: {
          owner_id?: string;
          sealed?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          id: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      session_note_versions: {
        Row: {
          appointment_id: string;
          owner_id: string;
          saved_at: string;
          sealed: string;
          version: number;
        };
        Insert: {
          appointment_id: string;
          owner_id?: string;
          saved_at: string;
          sealed: string;
          version: number;
        };
        Update: {
          appointment_id?: string;
          owner_id?: string;
          saved_at?: string;
          sealed?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "session_note_versions_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: false;
            referencedRelation: "session_notes";
            referencedColumns: ["appointment_id"];
          },
        ];
      };
      session_notes: {
        Row: {
          appointment_id: string;
          created_at: string;
          finished_at: string | null;
          owner_id: string;
          saved_at: string;
          sealed: string;
          version: number;
        };
        Insert: {
          appointment_id: string;
          created_at?: string;
          finished_at?: string | null;
          owner_id?: string;
          saved_at?: string;
          sealed: string;
          version?: number;
        };
        Update: {
          appointment_id?: string;
          created_at?: string;
          finished_at?: string | null;
          owner_id?: string;
          saved_at?: string;
          sealed?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "session_notes_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: true;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
        ];
      };
      vault_devices: {
        // `sealed` e `server_part` existem, mas ninguém as lê pela tabela.
        Row: {
          created_at: string;
          id: string;
          name: string;
          owner_id: string;
        };
        Insert: {
          id: string;
          name: string;
          sealed: string;
          server_part: string;
        };
        // A tabela não aceita alteração.
        Update: {
          [_ in never]: never;
        };
        Relationships: [];
      };
      vault_keys: {
        Row: {
          created_at: string;
          id: string;
          kind: string;
          owner_id: string;
          version: number;
          wrapped: Json;
        };
        Insert: {
          created_at?: string;
          id?: string;
          kind: string;
          owner_id?: string;
          version: number;
          wrapped: Json;
        };
        // A tabela só aceita leitura e inclusão.
        Update: {
          [_ in never]: never;
        };
        Relationships: [];
      };
      weekly_slots: {
        Row: {
          created_at: string;
          customer_id: string;
          end_date: string | null;
          id: string;
          owner_id: string;
          start_date: string;
          start_time: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          customer_id: string;
          end_date?: string | null;
          id?: string;
          owner_id?: string;
          start_date: string;
          start_time: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          customer_id?: string;
          end_date?: string | null;
          id?: string;
          owner_id?: string;
          start_date?: string;
          start_time?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "weekly_slots_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      change_weekly_slot: {
        Args: { p_slot_id: string; p_last_date: string; p_start_date: string; p_start_time: string };
        Returns: Database["public"]["Tables"]["weekly_slots"]["Row"];
      };
      generate_month_payments: {
        Args: { p_month: string };
        Returns: number;
      };
      generate_plan_payments: {
        Args: { p_plan_id: string; p_month: string };
        Returns: number;
      };
      get_payment_summary: {
        Args: { p_today: string; p_from: string; p_to: string };
        Returns: {
          received_total: number;
          received_count: number;
          pending_total: number;
          pending_count: number;
          overdue_total: number;
          overdue_count: number;
        }[];
      };
      release_vault_device: {
        Args: { p_device_id: string };
        Returns: { sealed: string; server_part: string }[];
      };
      restore_backup: {
        Args: {
          p_customers: Json;
          p_plans: Json;
          p_payments: Json;
          p_slots?: Json;
          p_appointments?: Json;
          p_profile_sealed?: string | null;
          p_notes?: Json;
          p_note_versions?: Json;
          p_anamneses?: Json;
        };
        Returns: number;
      };
      save_customer_with_billing_plan: {
        Args: {
          p_customer_id: string;
          p_is_new: boolean;
          p_sealed: string;
          p_plan_type: string;
          p_amount: number;
          p_amount_mode: string;
          p_occurrences_per_month: number | null;
          p_start_date: string | null;
        };
        Returns: {
          created_at: string;
          id: string;
          is_active: boolean;
          owner_id: string;
          sealed: string;
          updated_at: string;
        };
      };
    };
    Enums: {
      [_ in never]: never;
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
    Enums: {},
  },
} as const;

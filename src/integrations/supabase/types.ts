export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      ai_request_log: {
        Row: {
          client_key: string;
          created_at: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          client_key: string;
          created_at?: string;
          id?: string;
        };
        Update: {
          client_key?: string;
          created_at?: string;
          id?: string;
        };
        Relationships: [];
      };
      emergency_events: {
        Row: {
          code: string;
          created_at: string;
          device_id: string;
          health_snapshot: NonNullable<Json>;
          id: string;
          latitude: number | null;
          location_accuracy_m: number | null;
          location_label: string | null;
          longitude: number | null;
          notes: string | null;
          simulated: boolean;
          source: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          device_id: string;
          health_snapshot?: NonNullable<Json>;
          id?: string;
          latitude?: number | null;
          location_accuracy_m?: number | null;
          location_label?: string | null;
          longitude?: number | null;
          notes?: string | null;
          simulated?: boolean;
          source?: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          device_id?: string;
          health_snapshot?: NonNullable<Json>;
          id?: string;
          latitude?: number | null;
          location_accuracy_m?: number | null;
          location_label?: string | null;
          longitude?: number | null;
          notes?: string | null;
          simulated?: boolean;
          source?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      health_checkins: {
        Row: {
          created_at: string;
          date: string;
          energy: number | null;
          mood: number | null;
          notes: string | null;
          sleep_hours: number | null;
          sleep_quality: number | null;
          stress: number | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          date: string;
          energy?: number | null;
          mood?: number | null;
          notes?: string | null;
          sleep_hours?: number | null;
          sleep_quality?: number | null;
          stress?: number | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          date?: string;
          energy?: number | null;
          mood?: number | null;
          notes?: string | null;
          sleep_hours?: number | null;
          sleep_quality?: number | null;
          stress?: number | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      health_documents: {
        Row: {
          category: string;
          created_at: string;
          document_date: string;
          id: string;
          mime_type: string;
          size_bytes: number;
          storage_path: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category?: string;
          created_at?: string;
          document_date: string;
          id?: string;
          mime_type: string;
          size_bytes: number;
          storage_path: string;
          title: string;
          user_id: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          document_date?: string;
          id?: string;
          mime_type?: string;
          size_bytes?: number;
          storage_path?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      health_notification_preferences: {
        Row: {
          checkin_reminder_enabled: boolean;
          checkin_reminder_time: string;
          custom_reminders: Json;
          unusual_reading_alerts: boolean;
          updated_at: string;
          user_id: string;
          weekly_recap_enabled: boolean;
        };
        ComputedFields: never;
        Insert: {
          checkin_reminder_enabled?: boolean;
          checkin_reminder_time?: string;
          custom_reminders?: Json;
          unusual_reading_alerts?: boolean;
          updated_at?: string;
          user_id: string;
          weekly_recap_enabled?: boolean;
        };
        Update: {
          checkin_reminder_enabled?: boolean;
          checkin_reminder_time?: string;
          custom_reminders?: Json;
          unusual_reading_alerts?: boolean;
          updated_at?: string;
          user_id?: string;
          weekly_recap_enabled?: boolean;
        };
        Relationships: [];
      };
      health_symptoms: {
        Row: {
          created_at: string;
          duration_days: number | null;
          id: string;
          name: string;
          notes: string | null;
          severity: number;
          started_on: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          duration_days?: number | null;
          id?: string;
          name: string;
          notes?: string | null;
          severity: number;
          started_on: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          duration_days?: number | null;
          id?: string;
          name?: string;
          notes?: string | null;
          severity?: number;
          started_on?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      health_profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          dataset_initialized_at: string | null;
          display_name: string | null;
          id: string;
          surface_style: string | null;
          theme: string | null;
          username: string | null;
          voice_settings: Json | null;
          wallpaper: string | null;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          dataset_initialized_at?: string | null;
          display_name?: string | null;
          id: string;
          surface_style?: string | null;
          theme?: string | null;
          username?: string | null;
          voice_settings?: Json | null;
          wallpaper?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          dataset_initialized_at?: string | null;
          display_name?: string | null;
          id?: string;
          surface_style?: string | null;
          theme?: string | null;
          username?: string | null;
          voice_settings?: Json | null;
          wallpaper?: string | null;
        };
        Relationships: [];
      };
      health_daily_records: {
        Row: {
          date: string;
          environment: Json | null;
          resting_hr: number | null;
          simulated: boolean;
          sleep_hours: number | null;
          steps: number | null;
          user_id: string;
          water_ml: number | null;
        };
        ComputedFields: never;
        Insert: {
          date: string;
          environment?: Json | null;
          resting_hr?: number | null;
          simulated?: boolean;
          sleep_hours?: number | null;
          steps?: number | null;
          user_id: string;
          water_ml?: number | null;
        };
        Update: {
          date?: string;
          environment?: Json | null;
          resting_hr?: number | null;
          simulated?: boolean;
          sleep_hours?: number | null;
          steps?: number | null;
          user_id?: string;
          water_ml?: number | null;
        };
        Relationships: [];
      };
      health_bmi_records: {
        Row: {
          age: number | null;
          bmi: number;
          height_cm: number;
          id: string;
          recorded_at: string;
          status: string;
          user_id: string;
          weight_kg: number;
        };
        ComputedFields: never;
        Insert: {
          age?: number | null;
          bmi: number;
          height_cm: number;
          id: string;
          recorded_at: string;
          status: string;
          user_id: string;
          weight_kg: number;
        };
        Update: {
          age?: number | null;
          bmi?: number;
          height_cm?: number;
          id?: string;
          recorded_at?: string;
          status?: string;
          user_id?: string;
          weight_kg?: number;
        };
        Relationships: [];
      };
      health_aid_reports: {
        Row: {
          description: string;
          id: string;
          location: string;
          recorded_at: string;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          description: string;
          id: string;
          location: string;
          recorded_at: string;
          type: string;
          user_id: string;
        };
        Update: {
          description?: string;
          id?: string;
          location?: string;
          recorded_at?: string;
          type?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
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

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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

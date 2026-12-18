export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      arena_settings: {
        Row: {
          id: number
          mode: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          mode?: string
          updated_at?: string
        }
        Update: {
          id?: number
          mode?: string
          updated_at?: string
        }
        Relationships: []
      }
      chess_championships: {
        Row: {
          created_by: string
          ended_at: string | null
          id: string
          started_at: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_by?: string
          ended_at?: string | null
          id?: string
          started_at?: string
          status?: string
          title: string
        }
        Update: {
          created_by?: string
          ended_at?: string | null
          id?: string
          started_at?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      chess_duels: {
        Row: {
          black_id: string | null
          black_name: string | null
          black_school: string | null
          championship_id: string | null
          code: string
          created_at: string
          draw_offer: string | null
          fen: string
          id: string
          moves: NonNullable<Json>
          result: string | null
          status: string
          updated_at: string
          version: number
          white_id: string
          white_name: string
          white_school: string
        }
        ComputedFields: never
        Insert: {
          black_id?: string | null
          black_name?: string | null
          black_school?: string | null
          championship_id?: string | null
          code?: string
          created_at?: string
          draw_offer?: string | null
          fen?: string
          id?: string
          moves?: NonNullable<Json>
          result?: string | null
          status?: string
          updated_at?: string
          version?: number
          white_id?: string
          white_name: string
          white_school: string
        }
        Update: {
          black_id?: string | null
          black_name?: string | null
          black_school?: string | null
          championship_id?: string | null
          code?: string
          created_at?: string
          draw_offer?: string | null
          fen?: string
          id?: string
          moves?: NonNullable<Json>
          result?: string | null
          status?: string
          updated_at?: string
          version?: number
          white_id?: string
          white_name?: string
          white_school?: string
        }
        Relationships: [
          {
            foreignKeyName: "chess_duels_championship_id_fkey"
            columns: ["championship_id"]
            isOneToOne: false
            referencedRelation: "chess_championships"
            referencedColumns: ["id"]
          },
        ]
      }
      chess_points: {
        Row: {
          championship_id: string
          display_name: string
          duel_id: string
          points: number
          school: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          championship_id: string
          display_name: string
          duel_id: string
          points: number
          school: string
          user_id: string
        }
        Update: {
          championship_id?: string
          display_name?: string
          duel_id?: string
          points?: number
          school?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chess_points_championship_id_fkey"
            columns: ["championship_id"]
            isOneToOne: false
            referencedRelation: "chess_championships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chess_points_duel_id_fkey"
            columns: ["duel_id"]
            isOneToOne: false
            referencedRelation: "chess_duels"
            referencedColumns: ["id"]
          },
        ]
      }
      class_members: {
        Row: {
          class_id: string
          display_name: string
          joined_at: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          display_name?: string
          joined_at?: string
          student_id: string
        }
        Update: {
          class_id?: string
          display_name?: string
          joined_at?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_members_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          created_at: string
          id: string
          join_code: string
          level: string | null
          name: string
          subject: string | null
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          join_code?: string
          level?: string | null
          name: string
          subject?: string | null
          teacher_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          join_code?: string
          level?: string | null
          name?: string
          subject?: string | null
          teacher_id?: string
        }
        Relationships: []
      }
      exam_templates: {
        Row: {
          content: string
          created_at: string
          id: string
          is_national: boolean
          level: string | null
          owner_id: string
          subject: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_national?: boolean
          level?: string | null
          owner_id?: string
          subject?: string | null
          title: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_national?: boolean
          level?: string | null
          owner_id?: string
          subject?: string | null
          title?: string
        }
        Relationships: []
      }
      game_plays: {
        Row: {
          coins: number
          correct: number
          created_at: string
          display_name: string
          game_id: string
          id: string
          mistakes: NonNullable<Json>
          score: number
          total: number
          user_id: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          coins?: number
          correct: number
          created_at?: string
          display_name?: string
          game_id: string
          id?: string
          mistakes?: NonNullable<Json>
          score: number
          total: number
          user_id: string
          xp?: number
        }
        Update: {
          coins?: number
          correct?: number
          created_at?: string
          display_name?: string
          game_id?: string
          id?: string
          mistakes?: NonNullable<Json>
          score?: number
          total?: number
          user_id?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "game_plays_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "learning_games"
            referencedColumns: ["id"]
          },
        ]
      }
      game_profiles: {
        Row: {
          badges: string[]
          coins: number
          display_name: string
          games_played: number
          updated_at: string
          user_id: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          badges?: string[]
          coins?: number
          display_name?: string
          games_played?: number
          updated_at?: string
          user_id: string
          xp?: number
        }
        Update: {
          badges?: string[]
          coins?: number
          display_name?: string
          games_played?: number
          updated_at?: string
          user_id?: string
          xp?: number
        }
        Relationships: []
      }
      game_scores: {
        Row: {
          created_at: string
          game: string
          id: string
          school: string | null
          score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game: string
          id?: string
          school?: string | null
          score: number
          user_id?: string
        }
        Update: {
          created_at?: string
          game?: string
          id?: string
          school?: string | null
          score?: number
          user_id?: string
        }
        Relationships: []
      }
      learning_games: {
        Row: {
          cache_key: string | null
          chapter: string
          class_id: string | null
          created_at: string
          generated_by: string | null
          id: string
          kind: string
          level: string
          owner_id: string | null
          payload: NonNullable<Json>
          published: boolean
          resource_id: string | null
          subject: string
          title: string
        }
        ComputedFields: never
        Insert: {
          cache_key?: string | null
          chapter?: string
          class_id?: string | null
          created_at?: string
          generated_by?: string | null
          id?: string
          kind: string
          level?: string
          owner_id?: string | null
          payload: NonNullable<Json>
          published?: boolean
          resource_id?: string | null
          subject: string
          title: string
        }
        Update: {
          cache_key?: string | null
          chapter?: string
          class_id?: string | null
          created_at?: string
          generated_by?: string | null
          id?: string
          kind?: string
          level?: string
          owner_id?: string | null
          payload?: NonNullable<Json>
          published?: boolean
          resource_id?: string | null
          subject?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_games_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_games_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      library_items: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          exam: string | null
          file_path: string | null
          id: string
          kind: string
          level: string | null
          subject: string
          title: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          description?: string | null
          exam?: string | null
          file_path?: string | null
          id?: string
          kind?: string
          level?: string | null
          subject: string
          title: string
          year?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          exam?: string | null
          file_path?: string | null
          id?: string
          kind?: string
          level?: string | null
          subject?: string
          title?: string
          year?: number | null
        }
        Relationships: []
      }
      mission_results: {
        Row: {
          attempts: number
          completed_at: string
          created_at: string
          diploma_title: string
          id: string
          mission_id: string | null
          mission_slug: string
          mission_title: string
          score: number
          status: string
          user_id: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          attempts: number
          completed_at: string
          created_at?: string
          diploma_title: string
          id?: string
          mission_id?: string | null
          mission_slug: string
          mission_title: string
          score: number
          status: string
          user_id: string
          verified?: boolean
        }
        Update: {
          attempts?: number
          completed_at?: string
          created_at?: string
          diploma_title?: string
          id?: string
          mission_id?: string | null
          mission_slug?: string
          mission_title?: string
          score?: number
          status?: string
          user_id?: string
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "mission_results_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      missions: {
        Row: {
          active: boolean
          chapter: string
          cover_url: string | null
          created_at: string
          description: string
          difficulty: string
          diploma_title: string
          duration: number
          game_url: string | null
          id: string
          level: string
          objective: string
          slug: string
          subject: string
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          chapter?: string
          cover_url?: string | null
          created_at?: string
          description?: string
          difficulty?: string
          diploma_title?: string
          duration?: number
          game_url?: string | null
          id?: string
          level?: string
          objective?: string
          slug: string
          subject?: string
          title: string
        }
        Update: {
          active?: boolean
          chapter?: string
          cover_url?: string | null
          created_at?: string
          description?: string
          difficulty?: string
          diploma_title?: string
          duration?: number
          game_url?: string | null
          id?: string
          level?: string
          objective?: string
          slug?: string
          subject?: string
          title?: string
        }
        Relationships: []
      }
      payment_requests: {
        Row: {
          created_at: string
          email: string | null
          id: string
          method: string
          phone: string
          plan: string
          reference: string | null
          school_name: string | null
          seats: number | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          method: string
          phone: string
          plan?: string
          reference?: string | null
          school_name?: string | null
          seats?: number | null
          status?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          method?: string
          phone?: string
          plan?: string
          reference?: string | null
          school_name?: string | null
          seats?: number | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      progress: {
        Row: {
          completed: boolean
          resource_id: string
          score: number | null
          student_id: string
          total: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          resource_id: string
          score?: number | null
          student_id?: string
          total?: number | null
          updated_at?: string
        }
        Update: {
          completed?: boolean
          resource_id?: string
          score?: number | null
          student_id?: string
          total?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "progress_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_keys: {
        Row: {
          answer_key: string
          resource_id: string
          rubric: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer_key?: string
          resource_id: string
          rubric?: string
          updated_at?: string
        }
        Update: {
          answer_key?: string
          resource_id?: string
          rubric?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_keys_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: true
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      resources: {
        Row: {
          attachments: string[]
          class_id: string | null
          content: string
          created_at: string
          id: string
          level: string | null
          owner_id: string
          published: boolean
          questions: Json | null
          subject: string | null
          theme: string | null
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          attachments?: string[]
          class_id?: string | null
          content?: string
          created_at?: string
          id?: string
          level?: string | null
          owner_id: string
          published?: boolean
          questions?: Json | null
          subject?: string | null
          theme?: string | null
          title: string
          type: string
        }
        Update: {
          attachments?: string[]
          class_id?: string | null
          content?: string
          created_at?: string
          id?: string
          level?: string | null
          owner_id?: string
          published?: boolean
          questions?: Json | null
          subject?: string | null
          theme?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "resources_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      school_members: {
        Row: {
          created_at: string
          role: string
          school_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role?: string
          school_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          role?: string
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_members_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          active_until: string | null
          city: string | null
          contact: string | null
          created_at: string
          id: string
          name: string
          seats: number
        }
        ComputedFields: never
        Insert: {
          active_until?: string | null
          city?: string | null
          contact?: string | null
          created_at?: string
          id?: string
          name: string
          seats?: number
        }
        Update: {
          active_until?: string | null
          city?: string | null
          contact?: string | null
          created_at?: string
          id?: string
          name?: string
          seats?: number
        }
        Relationships: []
      }
      submissions: {
        Row: {
          ai_feedback: string | null
          ai_score: number | null
          attempt: number
          class_id: string | null
          created_at: string
          errors: NonNullable<Json>
          id: string
          parent_id: string | null
          photos: string[]
          remediation: string | null
          resource_id: string
          status: string
          student_id: string
          teacher_comment: string | null
          teacher_score: number | null
          transcription: string | null
        }
        ComputedFields: never
        Insert: {
          ai_feedback?: string | null
          ai_score?: number | null
          attempt?: number
          class_id?: string | null
          created_at?: string
          errors?: NonNullable<Json>
          id?: string
          parent_id?: string | null
          photos?: string[]
          remediation?: string | null
          resource_id: string
          status?: string
          student_id?: string
          teacher_comment?: string | null
          teacher_score?: number | null
          transcription?: string | null
        }
        Update: {
          ai_feedback?: string | null
          ai_score?: number | null
          attempt?: number
          class_id?: string | null
          created_at?: string
          errors?: NonNullable<Json>
          id?: string
          parent_id?: string | null
          photos?: string[]
          remediation?: string | null
          resource_id?: string
          status?: string
          student_id?: string
          teacher_comment?: string | null
          teacher_score?: number | null
          transcription?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "submissions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          plan: string
          pro_until: string
          trial_started_at: string | null
          trial_until: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          plan?: string
          pro_until: string
          trial_started_at?: string | null
          trial_until?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          plan?: string
          pro_until?: string
          trial_started_at?: string | null
          trial_until?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_class_student: {
        Args: { _class_id: string; _email: string; _name?: string }
        Returns: string
      }
      add_school_member: {
        Args: { _email: string; _role?: string; _school: string }
        Returns: string
      }
      admin_list_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          id: string
          is_admin: boolean
          plan: string
          pro_until: string
          school: string
        }[]
      }
      chess_standings: { Args: { _championship: string }; Returns: Json }
      commit_chess_turn: {
        Args: {
          _actor: string
          _draw_offer: string
          _fen: string
          _id: string
          _moves: Json
          _result: string
          _status: string
          _version: number
        }
        Returns: undefined
      }
      create_chess_duel: {
        Args: { _name: string; _ranked?: boolean; _school: string }
        Returns: string
      }
      director_add_member: {
        Args: { _email: string; _role: string; _school: string }
        Returns: string
      }
      director_remove_member: {
        Args: { _school: string; _user: string }
        Returns: undefined
      }
      game_leaderboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          games_played: number
          xp: number
        }[]
      }
      has_library_access: { Args: Record<PropertyKey, never>; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_arena_open: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_class_member: {
        Args: { _class: string; _user: string }
        Returns: boolean
      }
      is_class_teacher: {
        Args: { _class: string; _user: string }
        Returns: boolean
      }
      is_covered: { Args: { _user: string }; Returns: boolean }
      is_school_director: {
        Args: { _school: string; _user: string }
        Returns: boolean
      }
      is_school_director_any: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      join_chess_duel: {
        Args: { _code: string; _name: string; _school: string }
        Returns: string
      }
      join_class: { Args: { _code: string; _name: string }; Returns: string }
      library_subscription_is_paid: {
        Args: { _at: string; _pro_until: string; _trial_until: string }
        Returns: boolean
      }
      manage_chess_championship: {
        Args: { _action: string; _title?: string }
        Returns: string
      }
      my_schools: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_until: string
          city: string
          member_role: string
          name: string
          school_id: string
          seats: number
        }[]
      }
      school_leaderboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          players: number
          points: number
          school: string
        }[]
      }
      school_roster: {
        Args: { _school: string }
        Returns: {
          display_name: string
          email: string
          joined_at: string
          role: string
          user_id: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const

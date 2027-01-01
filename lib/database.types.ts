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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      bloqueios: {
        Row: {
          bloqueado_id: string
          bloqueador_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          bloqueado_id: string
          bloqueador_id: string
          created_at?: string
        }
        Update: {
          bloqueado_id?: string
          bloqueador_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bloqueios_bloqueado_id_fkey"
            columns: ["bloqueado_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bloqueios_bloqueador_id_fkey"
            columns: ["bloqueador_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogo_cache: {
        Row: {
          atualizado_em: string
          external_id: string
          fonte: string
          payload_json: NonNullable<Json>
          tipo: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          external_id: string
          fonte: string
          payload_json: NonNullable<Json>
          tipo: string
        }
        Update: {
          atualizado_em?: string
          external_id?: string
          fonte?: string
          payload_json?: NonNullable<Json>
          tipo?: string
        }
        Relationships: []
      }
      comentarios: {
        Row: {
          created_at: string
          jornada_id: string
          texto: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          jornada_id: string
          texto: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          jornada_id?: string
          texto?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comentarios_jornada_id_fkey"
            columns: ["jornada_id"]
            isOneToOne: true
            referencedRelation: "jornadas"
            referencedColumns: ["id"]
          },
        ]
      }
      itens: {
        Row: {
          capa: string | null
          capa_externa_url: string | null
          created_at: string
          criado_por: string
          criador_texto: string | null
          duracao_minutos: number | null
          external_id: string | null
          fonte_externa: string | null
          id: string
          tipo: string
          titulo: string
          total: number | null
          unidade: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capa?: string | null
          capa_externa_url?: string | null
          created_at?: string
          criado_por: string
          criador_texto?: string | null
          duracao_minutos?: number | null
          external_id?: string | null
          fonte_externa?: string | null
          id?: string
          tipo: string
          titulo: string
          total?: number | null
          unidade?: string | null
          updated_at?: string
        }
        Update: {
          capa?: string | null
          capa_externa_url?: string | null
          created_at?: string
          criado_por?: string
          criador_texto?: string | null
          duracao_minutos?: number | null
          external_id?: string | null
          fonte_externa?: string | null
          id?: string
          tipo?: string
          titulo?: string
          total?: number | null
          unidade?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "itens_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      jornadas: {
        Row: {
          comentario_publico: boolean
          created_at: string
          fim: string | null
          fim_precisao: string
          id: string
          inicio: string | null
          inicio_precisao: string
          item_id: string
          nota: number | null
          numero_ciclo: number
          privado: boolean
          status: string
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          comentario_publico?: boolean
          created_at?: string
          fim?: string | null
          fim_precisao?: string
          id?: string
          inicio?: string | null
          inicio_precisao?: string
          item_id: string
          nota?: number | null
          numero_ciclo?: number
          privado?: boolean
          status: string
          updated_at?: string
          usuario_id: string
        }
        Update: {
          comentario_publico?: boolean
          created_at?: string
          fim?: string | null
          fim_precisao?: string
          id?: string
          inicio?: string | null
          inicio_precisao?: string
          item_id?: string
          nota?: number | null
          numero_ciclo?: number
          privado?: boolean
          status?: string
          updated_at?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "jornadas_item_dono_fkey"
            columns: ["item_id", "usuario_id"]
            isOneToOne: false
            referencedRelation: "itens"
            referencedColumns: ["id", "criado_por"]
          },
          {
            foreignKeyName: "jornadas_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      perfis: {
        Row: {
          avatar_preset: string | null
          avatar_url: string | null
          bio: string | null
          created_at: string
          id: string
          nome: string
          publico: boolean
          tema: string
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_preset?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          id: string
          nome: string
          publico?: boolean
          tema?: string
          updated_at?: string
          username: string
        }
        Update: {
          avatar_preset?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          id?: string
          nome?: string
          publico?: boolean
          tema?: string
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      reacoes: {
        Row: {
          created_at: string
          registro_id: string
          tipo: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          registro_id: string
          tipo: string
          usuario_id: string
        }
        Update: {
          created_at?: string
          registro_id?: string
          tipo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reacoes_registro_id_fkey"
            columns: ["registro_id"]
            isOneToOne: false
            referencedRelation: "registros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reacoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      registros: {
        Row: {
          avanco: number | null
          created_at: string
          data: string
          episodio: number | null
          id: string
          jornada_id: string
          temporada: number | null
          valor_atual: number | null
        }
        ComputedFields: never
        Insert: {
          avanco?: number | null
          created_at?: string
          data?: string
          episodio?: number | null
          id?: string
          jornada_id: string
          temporada?: number | null
          valor_atual?: number | null
        }
        Update: {
          avanco?: number | null
          created_at?: string
          data?: string
          episodio?: number | null
          id?: string
          jornada_id?: string
          temporada?: number | null
          valor_atual?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "registros_jornada_id_fkey"
            columns: ["jornada_id"]
            isOneToOne: false
            referencedRelation: "jornadas"
            referencedColumns: ["id"]
          },
        ]
      }
      seguimentos: {
        Row: {
          created_at: string
          estado: string
          seguido_id: string
          seguidor_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado: string
          seguido_id: string
          seguidor_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          estado?: string
          seguido_id?: string
          seguidor_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "seguimentos_seguido_id_fkey"
            columns: ["seguido_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguimentos_seguidor_id_fkey"
            columns: ["seguidor_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      listar_meus_bloqueios: {
        Args: Record<PropertyKey, never>
        Returns: {
          bloqueado_id: string
          created_at: string
          nome: string
          username: string
        }[]
      }
      obter_contadores_perfil: {
        Args: {
          p_perfil_id: string
        }
        Returns: {
          seguidores: number
          seguindo: number
        }[]
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const

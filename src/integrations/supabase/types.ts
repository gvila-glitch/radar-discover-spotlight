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
      alertas: {
        Row: {
          angulo: string
          contexto: string
          creada_en: string
          entidad: string
          estado: string
          estado_actualizado_en: string | null
          estado_por: string | null
          id: number
          medios_discover: number
          medios_lista: string[]
          motivo_afinidad: string
          motivo_ruido: string | null
          no_cubrimos: string | null
          no_cubrimos_en: string | null
          no_cubrimos_por: string | null
          pieza_url: string | null
          prioridad: string
          que_ha_pasado: string | null
          que_ha_pasado_en: string | null
          que_ha_pasado_fuentes: NonNullable<Json>
          seccion_sugerida: string
          titulares_seo: NonNullable<Json>
          trends_activo: boolean
          trends_crecimiento: string | null
          wikipedia_ratio: number | null
          wikipedia_visitas: number | null
          x_desde: string | null
          x_posicion: number | null
        }
        ComputedFields: never
        Insert: {
          angulo?: string
          contexto?: string
          creada_en?: string
          entidad: string
          estado?: string
          estado_actualizado_en?: string | null
          estado_por?: string | null
          id?: never
          medios_discover?: number
          medios_lista?: string[]
          motivo_afinidad?: string
          motivo_ruido?: string | null
          no_cubrimos?: string | null
          no_cubrimos_en?: string | null
          no_cubrimos_por?: string | null
          pieza_url?: string | null
          prioridad: string
          que_ha_pasado?: string | null
          que_ha_pasado_en?: string | null
          que_ha_pasado_fuentes?: NonNullable<Json>
          seccion_sugerida?: string
          titulares_seo?: NonNullable<Json>
          trends_activo?: boolean
          trends_crecimiento?: string | null
          wikipedia_ratio?: number | null
          wikipedia_visitas?: number | null
          x_desde?: string | null
          x_posicion?: number | null
        }
        Update: {
          angulo?: string
          contexto?: string
          creada_en?: string
          entidad?: string
          estado?: string
          estado_actualizado_en?: string | null
          estado_por?: string | null
          id?: never
          medios_discover?: number
          medios_lista?: string[]
          motivo_afinidad?: string
          motivo_ruido?: string | null
          no_cubrimos?: string | null
          no_cubrimos_en?: string | null
          no_cubrimos_por?: string | null
          pieza_url?: string | null
          prioridad?: string
          que_ha_pasado?: string | null
          que_ha_pasado_en?: string | null
          que_ha_pasado_fuentes?: NonNullable<Json>
          seccion_sugerida?: string
          titulares_seo?: NonNullable<Json>
          trends_activo?: boolean
          trends_crecimiento?: string | null
          wikipedia_ratio?: number | null
          wikipedia_visitas?: number | null
          x_desde?: string | null
          x_posicion?: number | null
        }
        Relationships: []
      }
      autoridad_discover: {
        Row: {
          cargado_en: string
          clics: number
          desde: string
          hasta: string
          id: number
          url: string
        }
        ComputedFields: never
        Insert: {
          cargado_en?: string
          clics: number
          desde: string
          hasta: string
          id?: never
          url: string
        }
        Update: {
          cargado_en?: string
          clics?: number
          desde?: string
          hasta?: string
          id?: never
          url?: string
        }
        Relationships: []
      }
      config: {
        Row: {
          actualizado_en: string | null
          clave: string
          valor: string | null
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string | null
          clave: string
          valor?: string | null
        }
        Update: {
          actualizado_en?: string | null
          clave?: string
          valor?: string | null
        }
        Relationships: []
      }
      descartes_ia: {
        Row: {
          actualizada_en: string
          agencia: boolean
          clave: string
          contexto: string
          creada_en: string
          dia: string
          excepcion: string | null
          excepcion_en: string | null
          excepcion_por: string | null
          excepcion_tipo: string | null
          fuente: string
          fuerte: boolean
          id: number
          modelo: string
          motivo_ia: string
          nota: string | null
          puntos: number
          seccion_ia: string
          tema: string
          trends_crecimiento: string | null
          veredicto: string | null
          veredicto_en: string | null
          veredicto_por: string | null
          wikipedia_ratio: number | null
          wikipedia_visitas: number | null
          x_desde: string | null
          x_posicion: number | null
        }
        ComputedFields: never
        Insert: {
          actualizada_en?: string
          agencia?: boolean
          clave: string
          contexto?: string
          creada_en?: string
          dia: string
          excepcion?: string | null
          excepcion_en?: string | null
          excepcion_por?: string | null
          excepcion_tipo?: string | null
          fuente: string
          fuerte?: boolean
          id?: never
          modelo?: string
          motivo_ia?: string
          nota?: string | null
          puntos?: number
          seccion_ia?: string
          tema: string
          trends_crecimiento?: string | null
          veredicto?: string | null
          veredicto_en?: string | null
          veredicto_por?: string | null
          wikipedia_ratio?: number | null
          wikipedia_visitas?: number | null
          x_desde?: string | null
          x_posicion?: number | null
        }
        Update: {
          actualizada_en?: string
          agencia?: boolean
          clave?: string
          contexto?: string
          creada_en?: string
          dia?: string
          excepcion?: string | null
          excepcion_en?: string | null
          excepcion_por?: string | null
          excepcion_tipo?: string | null
          fuente?: string
          fuerte?: boolean
          id?: never
          modelo?: string
          motivo_ia?: string
          nota?: string | null
          puntos?: number
          seccion_ia?: string
          tema?: string
          trends_crecimiento?: string | null
          veredicto?: string | null
          veredicto_en?: string | null
          veredicto_por?: string | null
          wikipedia_ratio?: number | null
          wikipedia_visitas?: number | null
          x_desde?: string | null
          x_posicion?: number | null
        }
        Relationships: []
      }
      equipo: {
        Row: {
          email: string
          recibe_resumen: boolean
        }
        ComputedFields: never
        Insert: {
          email: string
          recibe_resumen?: boolean
        }
        Update: {
          email?: string
          recibe_resumen?: boolean
        }
        Relationships: []
      }
      equipo_roles: {
        Row: {
          email: string
          rol: string
        }
        ComputedFields: never
        Insert: {
          email: string
          rol: string
        }
        Update: {
          email?: string
          rol?: string
        }
        Relationships: []
      }
      exclusiones: {
        Row: {
          activo: boolean | null
          id: number
          motivo: string | null
          tipo: string | null
          valor: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean | null
          id?: never
          motivo?: string | null
          tipo?: string | null
          valor: string
        }
        Update: {
          activo?: boolean | null
          id?: never
          motivo?: string | null
          tipo?: string | null
          valor?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          alerta_id: number | null
          canal: string | null
          creado_en: string | null
          id: number
          usuario: string | null
          valoracion: string | null
        }
        ComputedFields: never
        Insert: {
          alerta_id?: number | null
          canal?: string | null
          creado_en?: string | null
          id?: never
          usuario?: string | null
          valoracion?: string | null
        }
        Update: {
          alerta_id?: number | null
          canal?: string | null
          creado_en?: string | null
          id?: never
          usuario?: string | null
          valoracion?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_alerta_id_fkey"
            columns: ["alerta_id"]
            isOneToOne: false
            referencedRelation: "alertas"
            referencedColumns: ["id"]
          },
        ]
      }
      medios_referencia: {
        Row: {
          activo: boolean | null
          dominio: string
          nombre: string | null
          top5: boolean | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean | null
          dominio: string
          nombre?: string | null
          top5?: boolean | null
        }
        Update: {
          activo?: boolean | null
          dominio?: string
          nombre?: string | null
          top5?: boolean | null
        }
        Relationships: []
      }
      piezas_publicadas: {
        Row: {
          capturada_en: string
          id: number
          publicada_en: string
          titulo: string
          url: string
        }
        ComputedFields: never
        Insert: {
          capturada_en?: string
          id?: never
          publicada_en: string
          titulo: string
          url: string
        }
        Update: {
          capturada_en?: string
          id?: never
          publicada_en?: string
          titulo?: string
          url?: string
        }
        Relationships: []
      }
      resumenes_email: {
        Row: {
          desde: string
          enviado_en: string
          error: string | null
          franja: string | null
          hasta: string
          id: number
          num_alertas: number
          ok: boolean | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          desde: string
          enviado_en?: string
          error?: string | null
          franja?: string | null
          hasta: string
          id?: never
          num_alertas?: number
          ok?: boolean | null
          tipo?: string
        }
        Update: {
          desde?: string
          enviado_en?: string
          error?: string | null
          franja?: string | null
          hasta?: string
          id?: never
          num_alertas?: number
          ok?: boolean | null
          tipo?: string
        }
        Relationships: []
      }
      snoop_articulos: {
        Row: {
          alerta: string | null
          entradilla: string | null
          id: number
          medio: string
          recibido_en: string | null
          titular: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          alerta?: string | null
          entradilla?: string | null
          id?: never
          medio: string
          recibido_en?: string | null
          titular?: string | null
          url: string
        }
        Update: {
          alerta?: string | null
          entradilla?: string | null
          id?: never
          medio?: string
          recibido_en?: string | null
          titular?: string | null
          url?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          environment: string
          id: string
          price_id: string
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          environment: string
          id?: string
          price_id: string
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          environment?: string
          id?: string
          price_id?: string
          status?: string
          stripe_customer_id?: string
          stripe_subscription_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trends: {
        Row: {
          capturado_en: string | null
          empezo_en: string | null
          id: number
          noticias: Json | null
          termino: string | null
          volumen: string | null
        }
        ComputedFields: never
        Insert: {
          capturado_en?: string | null
          empezo_en?: string | null
          id?: never
          noticias?: Json | null
          termino?: string | null
          volumen?: string | null
        }
        Update: {
          capturado_en?: string | null
          empezo_en?: string | null
          id?: never
          noticias?: Json | null
          termino?: string | null
          volumen?: string | null
        }
        Relationships: []
      }
      uso_llm: {
        Row: {
          creado_en: string | null
          id: number
          modelo: string | null
          prompt: string | null
          tokens_entrada: number | null
          tokens_salida: number | null
        }
        ComputedFields: never
        Insert: {
          creado_en?: string | null
          id?: never
          modelo?: string | null
          prompt?: string | null
          tokens_entrada?: number | null
          tokens_salida?: number | null
        }
        Update: {
          creado_en?: string | null
          id?: never
          modelo?: string | null
          prompt?: string | null
          tokens_entrada?: number | null
          tokens_salida?: number | null
        }
        Relationships: []
      }
      wikipedia_picos: {
        Row: {
          articulo: string
          capturado_en: string
          dia: string
          id: number
          media_previa: number
          ratio: number
          visitas: number
        }
        ComputedFields: never
        Insert: {
          articulo: string
          capturado_en?: string
          dia: string
          id?: never
          media_previa: number
          ratio: number
          visitas: number
        }
        Update: {
          articulo?: string
          capturado_en?: string
          dia?: string
          id?: never
          media_previa?: number
          ratio?: number
          visitas?: number
        }
        Relationships: []
      }
      x_tendencias: {
        Row: {
          capturado_en: string | null
          categoria: string | null
          id: number
          nombre: string | null
          posicion: number | null
          publicaciones: number | null
        }
        ComputedFields: never
        Insert: {
          capturado_en?: string | null
          categoria?: string | null
          id?: never
          nombre?: string | null
          posicion?: number | null
          publicaciones?: number | null
        }
        Update: {
          capturado_en?: string | null
          categoria?: string | null
          id?: never
          nombre?: string | null
          posicion?: number | null
          publicaciones?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adquirir_bloqueo_radar: {
        Args: { propietario: string; trabajo: string }
        Returns: boolean
      }
      anadir_excepcion_descarte: {
        Args: { p_id: number; p_linea: string; p_tipo: string }
        Returns: {
          actualizada_en: string
          agencia: boolean
          clave: string
          contexto: string
          creada_en: string
          dia: string
          excepcion: string | null
          excepcion_en: string | null
          excepcion_por: string | null
          excepcion_tipo: string | null
          fuente: string
          fuerte: boolean
          id: number
          modelo: string
          motivo_ia: string
          nota: string | null
          puntos: number
          seccion_ia: string
          tema: string
          trends_crecimiento: string | null
          veredicto: string | null
          veredicto_en: string | null
          veredicto_por: string | null
          wikipedia_ratio: number | null
          wikipedia_visitas: number | null
          x_desde: string | null
          x_posicion: number | null
        }
        SetofOptions: {
          from: "*"
          to: "descartes_ia"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      clave_entidad: { Args: { texto: string }; Returns: string }
      cruzar_snoop: { Args: { instante?: string }; Returns: Json }
      datos_discover: {
        Args: { instante: string; nombre: string }
        Returns: Json
      }
      datos_discover_desde: {
        Args: { desde: string; instante: string; nombre: string }
        Returns: Json
      }
      entidades_equivalentes: {
        Args: { a: string; b: string }
        Returns: boolean
      }
      es_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      es_equipo: { Args: Record<PropertyKey, never>; Returns: boolean }
      fusionar_alerta_reciente: {
        Args: { fila: Json; instante: string }
        Returns: Json
      }
      guardar_alertas_trends_atomicas: {
        Args: { candidatas: Json }
        Returns: Json
      }
      guardar_alertas_wikipedia_atomicas: {
        Args: { candidatas: Json }
        Returns: Json
      }
      liberar_bloqueo_radar: {
        Args: { propietario: string; trabajo: string }
        Returns: boolean
      }
      limpiar_piezas_publicadas: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      limpiar_snoop: { Args: Record<PropertyKey, never>; Returns: undefined }
      limpiar_trends: { Args: Record<PropertyKey, never>; Returns: undefined }
      limpiar_wikipedia_picos: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      limpiar_x_tendencias: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      marcar_descarte: {
        Args: { p_id: number; p_marcar: boolean; p_nota: string }
        Returns: {
          actualizada_en: string
          agencia: boolean
          clave: string
          contexto: string
          creada_en: string
          dia: string
          excepcion: string | null
          excepcion_en: string | null
          excepcion_por: string | null
          excepcion_tipo: string | null
          fuente: string
          fuerte: boolean
          id: number
          modelo: string
          motivo_ia: string
          nota: string | null
          puntos: number
          seccion_ia: string
          tema: string
          trends_crecimiento: string | null
          veredicto: string | null
          veredicto_en: string | null
          veredicto_por: string | null
          wikipedia_ratio: number | null
          wikipedia_visitas: number | null
          x_desde: string | null
          x_posicion: number | null
        }
        SetofOptions: {
          from: "*"
          to: "descartes_ia"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      parentesis_entidad: { Args: { texto: string }; Returns: string }
      puntuar_alerta: {
        Args: {
          creada_en: string
          entidad: string
          medios_discover: number
          motivo_afinidad: string
          trends_activo: boolean
          trends_crecimiento: string
          wikipedia_ratio: number
          x_desde: string
          x_posicion: number
        }
        Returns: Record<string, unknown>
      }
      volumen_numerico: { Args: { valor: string }; Returns: number }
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

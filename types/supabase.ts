export type Json
  = | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[]

export interface Database {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      group_students: {
        Row: {
          group_id: string
          id: string
          is_active: boolean
          joined_at: string
          left_at: string | null
          lessons_balance: number
          student_id: string
        }
        Insert: {
          group_id: string
          id?: string
          is_active?: boolean
          joined_at?: string
          left_at?: string | null
          lessons_balance?: number
          student_id: string
        }
        Update: {
          group_id?: string
          id?: string
          is_active?: boolean
          joined_at?: string
          left_at?: string | null
          lessons_balance?: number
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'group_students_group_id_fkey'
            columns: ['group_id']
            isOneToOne: false
            referencedRelation: 'groups'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'group_students_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'students'
            referencedColumns: ['id']
          },
        ]
      }
      groups: {
        Row: {
          color: string
          created_at: string
          description: string | null
          id: string
          is_archived: boolean
          name: string
          subject: string | null
          teacher_id: string
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          name: string
          subject?: string | null
          teacher_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          name?: string
          subject?: string | null
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'groups_teacher_id_fkey'
            columns: ['teacher_id']
            isOneToOne: false
            referencedRelation: 'teachers'
            referencedColumns: ['id']
          },
        ]
      }
      homework: {
        Row: {
          created_at: string
          description: string | null
          due_date: string | null
          group_id: string | null
          id: string
          student_id: string | null
          teacher_id: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          due_date?: string | null
          group_id?: string | null
          id?: string
          student_id?: string | null
          teacher_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          due_date?: string | null
          group_id?: string | null
          id?: string
          student_id?: string | null
          teacher_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'homework_group_id_fkey'
            columns: ['group_id']
            isOneToOne: false
            referencedRelation: 'groups'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'homework_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'students'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'homework_teacher_id_fkey'
            columns: ['teacher_id']
            isOneToOne: false
            referencedRelation: 'teachers'
            referencedColumns: ['id']
          },
        ]
      }
      homework_statuses: {
        Row: {
          homework_id: string
          id: string
          note: string | null
          status: Database['public']['Enums']['homework_status']
          student_id: string
          updated_at: string
        }
        Insert: {
          homework_id: string
          id?: string
          note?: string | null
          status?: Database['public']['Enums']['homework_status']
          student_id: string
          updated_at?: string
        }
        Update: {
          homework_id?: string
          id?: string
          note?: string | null
          status?: Database['public']['Enums']['homework_status']
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'homework_statuses_homework_id_fkey'
            columns: ['homework_id']
            isOneToOne: false
            referencedRelation: 'homework'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'homework_statuses_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'students'
            referencedColumns: ['id']
          },
        ]
      }
      lessons: {
        Row: {
          cancelled_at: string | null
          created_at: string
          end_time: string
          group_id: string | null
          id: string
          is_cancelled: boolean
          is_online: boolean
          location: string | null
          parent_lesson_id: string | null
          recurrence: Database['public']['Enums']['lesson_recurrence']
          recurrence_end_date: string | null
          start_time: string
          student_id: string | null
          teacher_id: string
          title: string | null
          updated_at: string
        }
        Insert: {
          cancelled_at?: string | null
          created_at?: string
          end_time: string
          group_id?: string | null
          id?: string
          is_cancelled?: boolean
          is_online?: boolean
          location?: string | null
          parent_lesson_id?: string | null
          recurrence?: Database['public']['Enums']['lesson_recurrence']
          recurrence_end_date?: string | null
          start_time: string
          student_id?: string | null
          teacher_id: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          cancelled_at?: string | null
          created_at?: string
          end_time?: string
          group_id?: string | null
          id?: string
          is_cancelled?: boolean
          is_online?: boolean
          location?: string | null
          parent_lesson_id?: string | null
          recurrence?: Database['public']['Enums']['lesson_recurrence']
          recurrence_end_date?: string | null
          start_time?: string
          student_id?: string | null
          teacher_id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'lessons_group_id_fkey'
            columns: ['group_id']
            isOneToOne: false
            referencedRelation: 'groups'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'lessons_parent_lesson_id_fkey'
            columns: ['parent_lesson_id']
            isOneToOne: false
            referencedRelation: 'lessons'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'lessons_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'students'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'lessons_teacher_id_fkey'
            columns: ['teacher_id']
            isOneToOne: false
            referencedRelation: 'teachers'
            referencedColumns: ['id']
          },
        ]
      }
      students: {
        Row: {
          created_at: string
          email: string | null
          first_name: string
          id: string
          individual_lessons_balance: number
          is_archived: boolean
          last_name: string
          notes: string | null
          parent_contact: string | null
          phone: string | null
          teacher_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          first_name: string
          id?: string
          individual_lessons_balance?: number
          is_archived?: boolean
          last_name: string
          notes?: string | null
          parent_contact?: string | null
          phone?: string | null
          teacher_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          first_name?: string
          id?: string
          individual_lessons_balance?: number
          is_archived?: boolean
          last_name?: string
          notes?: string | null
          parent_contact?: string | null
          phone?: string | null
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'students_teacher_id_fkey'
            columns: ['teacher_id']
            isOneToOne: false
            referencedRelation: 'teachers'
            referencedColumns: ['id']
          },
        ]
      }
      subscription_payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          paid_at: string | null
          plan: Database['public']['Enums']['subscription_plan']
          status: Database['public']['Enums']['subscription_payment_status']
          subscription_id: string
          teacher_id: string
          wayforpay_order_reference: string
          wayforpay_response: Json | null
          wayforpay_transaction_status: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          plan: Database['public']['Enums']['subscription_plan']
          status?: Database['public']['Enums']['subscription_payment_status']
          subscription_id: string
          teacher_id: string
          wayforpay_order_reference: string
          wayforpay_response?: Json | null
          wayforpay_transaction_status?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          paid_at?: string | null
          plan?: Database['public']['Enums']['subscription_plan']
          status?: Database['public']['Enums']['subscription_payment_status']
          subscription_id?: string
          teacher_id?: string
          wayforpay_order_reference?: string
          wayforpay_response?: Json | null
          wayforpay_transaction_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'subscription_payments_subscription_id_fkey'
            columns: ['subscription_id']
            isOneToOne: false
            referencedRelation: 'subscriptions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'subscription_payments_teacher_id_fkey'
            columns: ['teacher_id']
            isOneToOne: false
            referencedRelation: 'teachers'
            referencedColumns: ['id']
          },
        ]
      }
      subscriptions: {
        Row: {
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          plan: Database['public']['Enums']['subscription_plan']
          status: Database['public']['Enums']['subscription_status']
          teacher_id: string
          updated_at: string
          wayforpay_order_reference: string | null
        }
        Insert: {
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan?: Database['public']['Enums']['subscription_plan']
          status?: Database['public']['Enums']['subscription_status']
          teacher_id: string
          updated_at?: string
          wayforpay_order_reference?: string | null
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan?: Database['public']['Enums']['subscription_plan']
          status?: Database['public']['Enums']['subscription_status']
          teacher_id?: string
          updated_at?: string
          wayforpay_order_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'subscriptions_teacher_id_fkey'
            columns: ['teacher_id']
            isOneToOne: true
            referencedRelation: 'teachers'
            referencedColumns: ['id']
          },
        ]
      }
      teachers: {
        Row: {
          created_at: string
          email: string
          first_name: string
          id: string
          last_name: string
          locale: string
          phone: string | null
          timezone: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          first_name: string
          id: string
          last_name: string
          locale?: string
          phone?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          first_name?: string
          id?: string
          last_name?: string
          locale?: string
          phone?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      delete_lesson: {
        Args: { p_lesson_id: string, p_scope: string }
        Returns: number
      }
      show_limit: { Args: never, Returns: number }
      show_trgm: { Args: { '': string }, Returns: string[] }
      sync_lesson_series: {
        Args: { p_lesson_id: string, p_occurrences: string[] }
        Returns: {
          created: number
          deleted: number
          kept: number
        }[]
      }
    }
    Enums: {
      homework_status: 'not_done' | 'in_progress' | 'done' | 'needs_review'
      lesson_recurrence: 'none' | 'daily' | 'weekly' | 'biweekly' | 'monthly'
      subscription_payment_status: 'pending' | 'completed' | 'failed'
      subscription_plan: 'monthly' | 'yearly'
      subscription_status: 'active' | 'expired' | 'canceled'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
  | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
  | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
      & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
      ? R
      : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables']
    & DefaultSchema['Views'])
    ? (DefaultSchema['Tables']
      & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
        ? R
        : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
  | keyof DefaultSchema['Tables']
  | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
    Insert: infer I
  }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
  | keyof DefaultSchema['Tables']
  | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
    Update: infer U
  }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
  | keyof DefaultSchema['Enums']
  | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
  | keyof DefaultSchema['CompositeTypes']
  | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      homework_status: ['not_done', 'in_progress', 'done', 'needs_review'],
      lesson_recurrence: ['none', 'daily', 'weekly', 'biweekly', 'monthly'],
      subscription_payment_status: ['pending', 'completed', 'failed'],
      subscription_plan: ['monthly', 'yearly'],
      subscription_status: ['active', 'expired', 'canceled'],
    },
  },
} as const

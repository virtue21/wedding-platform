export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      user_profiles: {
        Row: {
          id: string
          bride_name: string
          groom_name: string
          created_at: string
        }
        Insert: {
          id: string
          bride_name: string
          groom_name: string
          created_at?: string
        }
        Update: {
          bride_name?: string
          groom_name?: string
        }
        Relationships: []
      }
      weddings: {
        Row: {
          id: string
          user_id: string
          slug: string
          wedding_date: string
          venue_name: string | null
          venue_address: string | null
          venue_state: string | null
          venue_lat: number | null
          venue_lng: number | null
          cover_image_url: string | null
          bank_name: string | null
          bank_code: string | null
          account_number: string | null
          account_name: string | null
          currency: 'NGN' | 'USD' | 'GBP' | 'USDT' | 'USDC'
          crypto_chain: string | null
          crypto_address: string | null
          rsvp_enabled: boolean
          rsvp_limit: number | null
          ceremony_time: string | null
          doors_time: string | null
          dress_code: string | null
          rsvp_deadline: string | null
          music_url: string | null
          story_title: string | null
          story_text: string | null
          show_story: boolean
          show_gallery: boolean
          gallery_downloads: boolean
          wishes_public: boolean
          bride_instagram: string | null
          groom_instagram: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          slug: string
          wedding_date: string
          venue_name?: string | null
          venue_address?: string | null
          venue_state?: string | null
          venue_lat?: number | null
          venue_lng?: number | null
          cover_image_url?: string | null
          bank_name?: string | null
          bank_code?: string | null
          account_number?: string | null
          account_name?: string | null
          currency?: 'NGN' | 'USD' | 'GBP' | 'USDT' | 'USDC'
          crypto_chain?: string | null
          crypto_address?: string | null
          rsvp_enabled?: boolean
          rsvp_limit?: number | null
          ceremony_time?: string | null
          doors_time?: string | null
          dress_code?: string | null
          rsvp_deadline?: string | null
          music_url?: string | null
          story_title?: string | null
          story_text?: string | null
          show_story?: boolean
          show_gallery?: boolean
          gallery_downloads?: boolean
          wishes_public?: boolean
          bride_instagram?: string | null
          groom_instagram?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          slug?: string
          wedding_date?: string
          venue_name?: string | null
          venue_address?: string | null
          venue_state?: string | null
          venue_lat?: number | null
          venue_lng?: number | null
          cover_image_url?: string | null
          bank_name?: string | null
          bank_code?: string | null
          account_number?: string | null
          account_name?: string | null
          currency?: 'NGN' | 'USD' | 'GBP' | 'USDT' | 'USDC'
          crypto_chain?: string | null
          crypto_address?: string | null
          rsvp_enabled?: boolean
          rsvp_limit?: number | null
          ceremony_time?: string | null
          doors_time?: string | null
          dress_code?: string | null
          rsvp_deadline?: string | null
          music_url?: string | null
          story_title?: string | null
          story_text?: string | null
          show_story?: boolean
          show_gallery?: boolean
          gallery_downloads?: boolean
          wishes_public?: boolean
          bride_instagram?: string | null
          groom_instagram?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      wedding_notes: {
        Row: {
          id: string
          wedding_id: string
          author_name: string
          message: string
          created_at: string
        }
        Insert: {
          id?: string
          wedding_id: string
          author_name: string
          message: string
          created_at?: string
        }
        Update: {
          message?: string
        }
        Relationships: []
      }
      wedding_photos: {
        Row: {
          id: string
          wedding_id: string
          uploader_name: string | null
          photo_url: string
          caption: string | null
          created_at: string
        }
        Insert: {
          id?: string
          wedding_id: string
          uploader_name?: string | null
          photo_url: string
          caption?: string | null
          created_at?: string
        }
        Update: {
          caption?: string | null
        }
        Relationships: []
      }
      relationship_subcategories: {
        Row: {
          id: string
          category_id: string
          label: string
          sort_order: number
        }
        Insert: {
          id?: string
          category_id: string
          label: string
          sort_order?: number
        }
        Update: {
          label?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: 'relationship_subcategories_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'relationship_categories'
            referencedColumns: ['id']
          }
        ]
      }
      relationship_categories: {
        Row: {
          id: string
          wedding_id: string
          side: 'bride' | 'groom'
          label: string
          sort_order: number
        }
        Insert: {
          id?: string
          wedding_id: string
          side: 'bride' | 'groom'
          label: string
          sort_order?: number
        }
        Update: {
          side?: 'bride' | 'groom'
          label?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: 'relationship_categories_wedding_id_fkey'
            columns: ['wedding_id']
            isOneToOne: false
            referencedRelation: 'weddings'
            referencedColumns: ['id']
          }
        ]
      }
      seat_tables: {
        Row: {
          id: string
          wedding_id: string
          label: string
          capacity: number
          sort_order: number
          category_id: string | null
          subcategory_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          wedding_id: string
          label: string
          capacity: number
          sort_order?: number
          category_id?: string | null
          subcategory_id?: string | null
          created_at?: string
        }
        Update: {
          label?: string
          capacity?: number
          sort_order?: number
          category_id?: string | null
          subcategory_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'seat_tables_wedding_id_fkey'
            columns: ['wedding_id']
            isOneToOne: false
            referencedRelation: 'weddings'
            referencedColumns: ['id']
          }
        ]
      }
      guests: {
        Row: {
          id: string
          wedding_id: string
          full_name: string
          phone: string
          email: string | null
          side: 'bride' | 'groom' | 'both'
          category_id: string
          subcategory_id: string | null
          table_id: string | null
          rsvp_date: string
          is_removed: boolean
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          wedding_id: string
          full_name: string
          phone: string
          email?: string | null
          side: 'bride' | 'groom' | 'both'
          category_id: string
          subcategory_id?: string | null
          table_id?: string | null
          rsvp_date?: string
          is_removed?: boolean
          notes?: string | null
          created_at?: string
        }
        Update: {
          full_name?: string
          phone?: string
          email?: string | null
          side?: 'bride' | 'groom' | 'both'
          category_id?: string
          subcategory_id?: string | null
          table_id?: string | null
          is_removed?: boolean
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'guests_wedding_id_fkey'
            columns: ['wedding_id']
            isOneToOne: false
            referencedRelation: 'weddings'
            referencedColumns: ['id']
          }
        ]
      }
      registry_items: {
        Row: {
          id: string
          wedding_id: string
          name: string
          description: string | null
          image_url: string | null
          price: number
          currency: string | null
          checkout_link: string | null
          quantity_needed: number
          quantity_claimed: number
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          wedding_id: string
          name: string
          description?: string | null
          image_url?: string | null
          price: number
          currency?: string | null
          checkout_link?: string | null
          quantity_needed?: number
          quantity_claimed?: number
          sort_order?: number
          created_at?: string
        }
        Update: {
          name?: string
          description?: string | null
          image_url?: string | null
          price?: number
          currency?: string | null
          checkout_link?: string | null
          quantity_needed?: number
          quantity_claimed?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: 'registry_items_wedding_id_fkey'
            columns: ['wedding_id']
            isOneToOne: false
            referencedRelation: 'weddings'
            referencedColumns: ['id']
          }
        ]
      }
      wedding_payment_methods: {
        Row: {
          id: string
          wedding_id: string
          currency: string
          bank_name: string | null
          bank_code: string | null
          account_number: string | null
          account_name: string | null
          crypto_chain: string | null
          crypto_address: string | null
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          wedding_id: string
          currency: string
          bank_name?: string | null
          bank_code?: string | null
          account_number?: string | null
          account_name?: string | null
          crypto_chain?: string | null
          crypto_address?: string | null
          sort_order?: number
          created_at?: string
        }
        Update: {
          bank_name?: string | null
          bank_code?: string | null
          account_number?: string | null
          account_name?: string | null
          crypto_chain?: string | null
          crypto_address?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: 'wedding_payment_methods_wedding_id_fkey'
            columns: ['wedding_id']
            isOneToOne: false
            referencedRelation: 'weddings'
            referencedColumns: ['id']
          }
        ]
      }
      wedding_locations: {
        Row: {
          id: string
          wedding_id: string
          label: string
          venue_name: string | null
          venue_address: string | null
          venue_state: string | null
          venue_lat: number | null
          venue_lng: number | null
          time_label: string | null
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          wedding_id: string
          label: string
          venue_name?: string | null
          venue_address?: string | null
          venue_state?: string | null
          venue_lat?: number | null
          venue_lng?: number | null
          time_label?: string | null
          sort_order?: number
          created_at?: string
        }
        Update: {
          label?: string
          venue_name?: string | null
          venue_address?: string | null
          venue_state?: string | null
          venue_lat?: number | null
          venue_lng?: number | null
          time_label?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      wedding_story_slides: {
        Row: {
          id: string
          wedding_id: string
          slide_number: number
          title: string | null
          body: string
          image_url: string | null
          created_at: string
        }
        Insert: {
          id?: string
          wedding_id: string
          slide_number?: number
          title?: string | null
          body: string
          image_url?: string | null
          created_at?: string
        }
        Update: {
          slide_number?: number
          title?: string | null
          body?: string
          image_url?: string | null
        }
        Relationships: []
      }
      wedding_gallery: {
        Row: {
          id: string
          wedding_id: string
          image_url: string
          thumb_url: string | null
          caption: string | null
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          wedding_id: string
          image_url: string
          thumb_url?: string | null
          caption?: string | null
          sort_order?: number
          created_at?: string
        }
        Update: {
          image_url?: string
          thumb_url?: string | null
          caption?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      cash_gift_receipts: {
        Row: {
          id: string
          wedding_id: string
          registry_item_id: string | null
          guest_name: string
          phone: string | null
          amount: number | null
          receipt_url: string
          currency: string
          note: string | null
          submitted_at: string
          is_confirmed: boolean
        }
        Insert: {
          id?: string
          wedding_id: string
          registry_item_id?: string | null
          guest_name: string
          phone?: string | null
          amount?: number | null
          receipt_url: string
          currency?: string
          note?: string | null
          submitted_at?: string
          is_confirmed?: boolean
        }
        Update: {
          is_confirmed?: boolean
          note?: string | null
        }
        Relationships: []
      }
      gift_claims: {
        Row: {
          id: string
          registry_item_id: string
          guest_name: string
          phone: string | null
          guest_id: string | null
          claimed_at: string
          is_received: boolean
        }
        Insert: {
          id?: string
          registry_item_id: string
          guest_name: string
          phone?: string | null
          guest_id?: string | null
          claimed_at?: string
          is_received?: boolean
        }
        Update: {
          is_received?: boolean
        }
        Relationships: [
          {
            foreignKeyName: 'gift_claims_registry_item_id_fkey'
            columns: ['registry_item_id']
            isOneToOne: false
            referencedRelation: 'registry_items'
            referencedColumns: ['id']
          }
        ]
      }
      plans: {
        Row: {
          id: string
          name: string
          price: number
          guest_cap: number | null
          registry_item_cap: number | null
          table_cap: number | null
          has_moments: boolean
          has_story_images: boolean
          has_gift_reminders: boolean
          has_thank_you_emails: boolean
          moments_upload_cap: number | null
          has_cover_image: boolean
          has_digital_iv: boolean
          has_gate_scanner: boolean
          is_active: boolean
          sort_order: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          price: number
          guest_cap?: number | null
          registry_item_cap?: number | null
          table_cap?: number | null
          has_moments?: boolean
          has_story_images?: boolean
          has_gift_reminders?: boolean
          has_thank_you_emails?: boolean
          moments_upload_cap?: number | null
          has_cover_image?: boolean
          has_digital_iv?: boolean
          has_gate_scanner?: boolean
          is_active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          name?: string
          price?: number
          guest_cap?: number | null
          registry_item_cap?: number | null
          table_cap?: number | null
          has_moments?: boolean
          has_story_images?: boolean
          has_gift_reminders?: boolean
          has_thank_you_emails?: boolean
          moments_upload_cap?: number | null
          has_cover_image?: boolean
          has_digital_iv?: boolean
          has_gate_scanner?: boolean
          is_active?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      wedding_subscriptions: {
        Row: {
          id: string
          wedding_id: string
          plan_id: string
          paystack_reference: string | null
          status: 'pending' | 'active' | 'expired' | 'paused' | 'cancelled'
          amount_paid: number | null
          activated_at: string | null
          expires_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          wedding_id: string
          plan_id: string
          paystack_reference?: string | null
          status?: 'pending' | 'active' | 'expired' | 'paused' | 'cancelled'
          amount_paid?: number | null
          activated_at?: string | null
          expires_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          plan_id?: string
          paystack_reference?: string | null
          status?: 'pending' | 'active' | 'expired' | 'paused' | 'cancelled'
          amount_paid?: number | null
          activated_at?: string | null
          expires_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wedding_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          }
        ]
      }
      registry_catalog: {
        Row: {
          id: string
          category: string
          tier: 'budget' | 'premium'
          item_name: string | null
          price_low: number | null
          price_high: number | null
          retailer_url: string | null
          image_url: string | null
          notes: string | null
          needs_sourcing: boolean
          last_verified_date: string | null
          sort_order: number
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          category: string
          tier: 'budget' | 'premium'
          item_name?: string | null
          price_low?: number | null
          price_high?: number | null
          retailer_url?: string | null
          image_url?: string | null
          notes?: string | null
          needs_sourcing?: boolean
          last_verified_date?: string | null
          sort_order?: number
          is_active?: boolean
        }
        Update: {
          category?: string
          tier?: 'budget' | 'premium'
          item_name?: string | null
          price_low?: number | null
          price_high?: number | null
          retailer_url?: string | null
          image_url?: string | null
          notes?: string | null
          needs_sourcing?: boolean
          last_verified_date?: string | null
          sort_order?: number
          is_active?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      wedding_registry_preferences: {
        Row: {
          wedding_id: string
          cooking_frequency: 'rarely' | 'sometimes' | 'often' | null
          household_size: '1-2' | '3-4' | '5+' | null
          budget_band: 'lean' | 'standard' | 'generous' | null
          owned_categories: string[]
          delivery_state: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          wedding_id: string
          cooking_frequency?: string | null
          household_size?: string | null
          budget_band?: string | null
          owned_categories?: string[]
          delivery_state?: string | null
          updated_at?: string
        }
        Update: {
          cooking_frequency?: string | null
          household_size?: string | null
          budget_band?: string | null
          owned_categories?: string[]
          delivery_state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_gift: {
        Args: { item_id: string; claimer_name: string; claimer_phone?: string | null; p_guest_id?: string | null }
        Returns: {
          id: string
          registry_item_id: string
          guest_name: string
          phone: string | null
          guest_id: string | null
          claimed_at: string
          is_received: boolean
        }
      }
    }
    Enums: {
      guest_side: 'bride' | 'groom' | 'both'
      category_side: 'bride' | 'groom'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']

export type WeddingRow = Tables<'weddings'>
export type UserProfile = Tables<'user_profiles'>
export type RelationshipCategory = Tables<'relationship_categories'>
export type RelationshipSubcategory = Tables<'relationship_subcategories'>
export type SeatTable = Tables<'seat_tables'>
export type GuestRow = Tables<'guests'>
export type RegistryItem = Tables<'registry_items'>
export type GiftClaim = Tables<'gift_claims'>
export type CashGiftReceipt = Tables<'cash_gift_receipts'>
export type WeddingPaymentMethod = Tables<'wedding_payment_methods'>

export type WeddingNote = Tables<'wedding_notes'>
export type WeddingPhoto = Tables<'wedding_photos'>
export type WeddingStorySlide = Tables<'wedding_story_slides'>
export type WeddingLocation = Tables<'wedding_locations'>
export type GalleryPhoto = Tables<'wedding_gallery'>

export type Plan = Tables<'plans'>
export type WeddingSubscription = Tables<'wedding_subscriptions'>

// Legacy aliases
export type Wedding = WeddingRow
export type Guest = GuestRow

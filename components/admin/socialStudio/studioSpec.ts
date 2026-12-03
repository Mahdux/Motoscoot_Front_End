/**
 * Social Media Studio V3.18 — normative configuration.
 *
 * GENERATED from spec/moto-scoot-social-media-studio-v3.18.spec.json (the
 * commanditaire's contract). Do not edit by hand: change the JSON and
 * regenerate; utils/socialStudioSpec.test.ts fails if the two drift apart.
 */
export const STUDIO_SPEC = {
  "schema_version": "1.0.0",
  "studio_version": "3.18",
  "project": "Moto-Scoot.tn",
  "locale": "fr-TN",
  "timezone": "Africa/Tunis",
  "purpose": "Spécification de reconstruction native du Social Media Studio dans le back-office existant. Ce JSON est une configuration et un contrat logique, pas un fichier importable de fiches moto ni des routes API réelles.",
  "source": {
    "file": "moto-scoot-social-media-studio-v3.18-unified.html",
    "sha256": "0a2452cd48aa2e2a10db3f9eebdbaf00b55a8f74aca0aec36cb9fb91ce35e32e",
    "reference": "HTML autonome, rendu Canvas 2D, version validée graphiquement",
    "production_api_verified": false,
    "source_of_truth_order": [
      "Presets explicites de ce JSON",
      "Composition Canvas du HTML de référence",
      "Conventions et services existants du dépôt pour l’intégration"
    ]
  },
  "integration": {
    "strategy": "native_existing_backoffice",
    "discover_before_editing": [
      "framework et architecture",
      "navigation et routes admin",
      "authentification, permissions et CSRF",
      "services catalogue, modèles, marques, images et tarifs",
      "analytics des consultations de modèles, règles de déduplication et filtres",
      "conventions de tests, build et migrations"
    ],
    "reuse_existing_services": true,
    "new_database": false,
    "new_authentication": false,
    "actual_api_routes": null,
    "adapter_name": "motoScootStudioData",
    "adapter_methods": [
      "catalog",
      "rankings"
    ],
    "read_only_catalog_and_analytics": true,
    "demo_data_in_production": false,
    "no_hardcoded_api_credentials": true,
    "production_default_module": "stats",
    "production_default_format": "ip"
  },
  "formats": {
    "ip": {
      "label": "Instagram Post 4:5",
      "width": 1080,
      "height": 1350,
      "safe_margins": {
        "top": 65,
        "bottom": 65,
        "left": 65,
        "right": 65
      },
      "manual_margins_default": {
        "top": 134,
        "bottom": 77,
        "left": 90,
        "right": 90
      }
    },
    "fp": {
      "label": "Facebook Post 4:5",
      "width": 1080,
      "height": 1350,
      "safe_margins": {
        "top": 65,
        "bottom": 65,
        "left": 65,
        "right": 65
      },
      "manual_margins_default": {
        "top": 134,
        "bottom": 77,
        "left": 90,
        "right": 90
      }
    },
    "is": {
      "label": "Instagram Story 9:16",
      "width": 1080,
      "height": 1920,
      "safe_margins": {
        "top": 270,
        "bottom": 672,
        "left": 65,
        "right": 65
      },
      "manual_margins_default": {
        "top": 55,
        "bottom": 55,
        "left": 55,
        "right": 55
      }
    },
    "fs": {
      "label": "Facebook Story 9:16",
      "width": 1080,
      "height": 1920,
      "safe_margins": {
        "top": 270,
        "bottom": 672,
        "left": 65,
        "right": 65
      },
      "manual_margins_default": {
        "top": 55,
        "bottom": 55,
        "left": 55,
        "right": 55
      }
    },
    "tp": {
      "label": "TikTok Post 9:16",
      "width": 1080,
      "height": 1920,
      "safe_margins": {
        "top": 240,
        "bottom": 660,
        "left": 120,
        "right": 300
      },
      "manual_margins_default": {
        "top": 123,
        "bottom": 182,
        "left": 126,
        "right": 180
      }
    },
    "ts": {
      "label": "TikTok Story 9:16",
      "width": 1080,
      "height": 1920,
      "safe_margins": {
        "top": 270,
        "bottom": 672,
        "left": 120,
        "right": 180
      },
      "manual_margins_default": {
        "top": 55,
        "bottom": 55,
        "left": 55,
        "right": 55
      }
    },
    "i34": {
      "label": "Instagram Post 3:4",
      "width": 1080,
      "height": 1440,
      "safe_margins": {
        "top": 65,
        "bottom": 65,
        "left": 65,
        "right": 65
      },
      "manual_margins_default": {
        "top": 156,
        "bottom": 72,
        "left": 70,
        "right": 70
      }
    }
  },
  "margin_policy": {
    "units": "pixels_on_final_canvas",
    "order": [
      "top",
      "bottom",
      "left",
      "right"
    ],
    "safe_inner_padding": 12,
    "minimum_content_width": 180,
    "minimum_content_height": 100,
    "manual_margins_shared_between_modules_per_format": true,
    "safety_toggle_independent_per_module_and_format": true,
    "rtl_tiktok_swaps_safe_left_right": true,
    "manual_outside_safe_zone": "warning_only",
    "invalid_geometry": "block_export",
    "guides_in_export": false,
    "safe_presets_are_conservative_not_official_guarantees": true,
    "controls": {
      "marginTop": {
        "label": "Marge haute",
        "min": 0,
        "max": 700,
        "default": 55,
        "unit": "px",
        "step": 1
      },
      "marginBottom": {
        "label": "Marge basse",
        "min": 0,
        "max": 700,
        "default": 55,
        "unit": "px",
        "step": 1
      },
      "marginLeft": {
        "label": "Marge gauche",
        "min": 0,
        "max": 400,
        "default": 55,
        "unit": "px",
        "step": 1
      },
      "marginRight": {
        "label": "Marge droite",
        "min": 0,
        "max": 400,
        "default": 55,
        "unit": "px",
        "step": 1
      }
    }
  },
  "state_policy": {
    "defaults_by_module_and_format": true,
    "session_edits_preserved_when_switching": true,
    "manual_margins_scope": "format",
    "composition_scope": "module+format",
    "banner_scope": "module+format",
    "preserve_filters_and_vehicle_selection_on_switch": true,
    "reset_current_preset": "restore initial values for selected module and format; restore shared manual margins only when explicitly resetting margins",
    "reset_all": "explicit action",
    "persistent_user_presets": "optional only if existing settings storage supports it; not required for parity",
    "implementation_note": "Initialize all seven format drafts independently. Avoid delayed DOM mutation after render or shared footer values overwriting presets. The prototype has incomplete state isolation; this is an intentional production correction."
  },
  "design": {
    "background": "#FFFFFF",
    "ink": "#171717",
    "primary_orange": "#FF5908",
    "highlight_orange": "#C74200",
    "row_gray": "#F6F6F6",
    "decor_light": "#FFD0B4",
    "note_gray": "#626262",
    "unit_gray": "#555555",
    "divider": "#D9D9D9",
    "bar_track": "#DCDCE0",
    "font_stack": [
      "Inter",
      "Lato",
      "Arial",
      "sans-serif"
    ],
    "reference_font_behavior": "Use exact available fonts from site or bundle approved local fonts; Canvas waits for fonts. Reference uses Arial for many texts and Inter/Lato/Arial fallback for title and banner. Do not arbitrarily replace or stretch fonts.",
    "decorations": {
      "top_left_orange": [
        [
          0,
          0
        ],
        [
          86,
          0
        ],
        [
          0,
          94
        ]
      ],
      "top_left_light": [
        [
          105,
          0
        ],
        [
          145,
          0
        ],
        [
          0,
          159
        ],
        [
          0,
          116
        ]
      ],
      "bottom_right": "[(1080,H),(994,H),(1080,H-94)]"
    },
    "logo": "Original M asset embedded in reference HTML; prefer matching existing asset; preserve proportions."
  },
  "ui": {
    "language": "fr",
    "layout": "Deux onglets, colonne réglages à gauche, aperçu Canvas à droite, format sélectionnable, statut, export PNG et JSON. Responsive: aperçu au-dessus sur mobile. Intégrer au design system et à la navigation admin existants.",
    "live_preview": true,
    "accessible_controls": true,
    "slider_output_visible": true,
    "show_loading_empty_error_states": true,
    "sections": {
      "stats": [
        "01 · Statistiques",
        "02 · Composition du Top 10",
        "03 · Note informative",
        "Bandeau publicitaire commun",
        "05 · Zones de sécurité"
      ],
      "versus": [
        "01 · Véhicules",
        "02 · Caractéristiques",
        "03 · Composition",
        "Bandeau publicitaire commun",
        "05 · Zones de sécurité"
      ]
    }
  },
  "banner": {
    "defaults": {
      "footer": true,
      "footerLayout": "inline",
      "line1": "TOUS LES MODÈLES SUR",
      "line2": "WWW.MOTO-SCOOT.TN"
    },
    "weights": [
      400,
      700
    ],
    "text_color": "#FFFFFF",
    "radius": 18,
    "layout_options": [
      "inline",
      "stacked"
    ],
    "controls": {
      "inter": {
        "label": "Interligne du bandeau",
        "min": 0,
        "max": 36,
        "default": 10,
        "unit": "px",
        "step": 1
      },
      "pad": {
        "label": "Marge intérieure",
        "min": 6,
        "max": 30,
        "default": 18,
        "unit": "px",
        "step": 1
      },
      "fs": {
        "label": "Taille du texte du bandeau",
        "min": 70,
        "max": 125,
        "default": 77,
        "unit": "%",
        "step": 1
      }
    },
    "inline": {
      "target_size_formula": "34*fs/100",
      "same_baseline": true,
      "same_font_size": true,
      "gap_formula": "size*0.34",
      "horizontal_alignment": "center",
      "height_formula": "2*pad+size*1.25",
      "max_width_formula": "W-2*max(14,pad)",
      "min_readable_font_px": 20,
      "fit": "measure both runs together; shrink proportionally; no wrapping",
      "disable_interline": true
    },
    "stacked": {
      "target_sizes_formula": [
        "27*fs/100",
        "34*fs/100"
      ],
      "line_height_factor": 1.18,
      "enable_interline": true
    }
  },
  "statistics": {
    "template_version": "2.3 PRO",
    "presets": {
      "ip": {
        "safe": false,
        "controls": {
          "rTitle": 91,
          "rLogo": 100,
          "rPeriodGap": 105,
          "rGap": 12,
          "rRadius": 18,
          "rBrandNames": 75,
          "rModelNames": 100,
          "rValues": 100,
          "rNoteSize": 21,
          "rNoteGap": 66,
          "rNoteFooterGap": 0,
          "inter": 10,
          "pad": 18,
          "fs": 77
        }
      },
      "fp": {
        "safe": false,
        "controls": {
          "rTitle": 91,
          "rLogo": 100,
          "rPeriodGap": 105,
          "rGap": 12,
          "rRadius": 18,
          "rBrandNames": 75,
          "rModelNames": 100,
          "rValues": 100,
          "rNoteSize": 21,
          "rNoteGap": 66,
          "rNoteFooterGap": 0,
          "inter": 10,
          "pad": 18,
          "fs": 77
        }
      },
      "is": {
        "safe": true,
        "controls": {
          "rTitle": 91,
          "rLogo": 100,
          "rPeriodGap": 105,
          "rGap": 12,
          "rRadius": 18,
          "rBrandNames": 75,
          "rModelNames": 100,
          "rValues": 100,
          "rNoteSize": 21,
          "rNoteGap": 66,
          "rNoteFooterGap": 0,
          "inter": 10,
          "pad": 18,
          "fs": 77
        }
      },
      "fs": {
        "safe": true,
        "controls": {
          "rTitle": 91,
          "rLogo": 100,
          "rPeriodGap": 105,
          "rGap": 12,
          "rRadius": 18,
          "rBrandNames": 75,
          "rModelNames": 100,
          "rValues": 100,
          "rNoteSize": 21,
          "rNoteGap": 66,
          "rNoteFooterGap": 0,
          "inter": 10,
          "pad": 18,
          "fs": 77
        }
      },
      "tp": {
        "safe": true,
        "controls": {
          "rTitle": 91,
          "rLogo": 100,
          "rPeriodGap": 105,
          "rGap": 12,
          "rRadius": 18,
          "rBrandNames": 75,
          "rModelNames": 100,
          "rValues": 100,
          "rNoteSize": 21,
          "rNoteGap": 66,
          "rNoteFooterGap": 0,
          "inter": 10,
          "pad": 18,
          "fs": 77
        }
      },
      "ts": {
        "safe": true,
        "controls": {
          "rTitle": 91,
          "rLogo": 100,
          "rPeriodGap": 105,
          "rGap": 12,
          "rRadius": 18,
          "rBrandNames": 75,
          "rModelNames": 100,
          "rValues": 100,
          "rNoteSize": 21,
          "rNoteGap": 66,
          "rNoteFooterGap": 0,
          "inter": 10,
          "pad": 18,
          "fs": 77
        }
      },
      "i34": {
        "safe": false,
        "controls": {
          "rTitle": 91,
          "rLogo": 100,
          "rPeriodGap": 105,
          "rGap": 12,
          "rRadius": 18,
          "rBrandNames": 75,
          "rModelNames": 100,
          "rValues": 100,
          "rNoteSize": 25,
          "rNoteGap": 66,
          "rNoteFooterGap": 0,
          "inter": 10,
          "pad": 18,
          "fs": 77
        }
      }
    },
    "controls": {
      "rTitle": {
        "label": "Taille des titres",
        "min": 70,
        "max": 115,
        "default": 91,
        "unit": "%",
        "step": 1
      },
      "rLogo": {
        "label": "Taille du logo M",
        "min": 60,
        "max": 125,
        "default": 100,
        "unit": "%",
        "step": 1
      },
      "rPeriodGap": {
        "label": "Espace période → classement",
        "min": 0,
        "max": 180,
        "default": 105,
        "unit": "px",
        "step": 1
      },
      "rGap": {
        "label": "Espacement des lignes",
        "min": 0,
        "max": 24,
        "default": 12,
        "unit": "px",
        "step": 1
      },
      "rRadius": {
        "label": "Arrondi des lignes",
        "min": 0,
        "max": 36,
        "default": 18,
        "unit": "px",
        "step": 1
      },
      "rBrandNames": {
        "label": "Taille des noms de marques",
        "min": 60,
        "max": 150,
        "default": 75,
        "unit": "%",
        "step": 1
      },
      "rModelNames": {
        "label": "Taille des noms de modèles",
        "min": 60,
        "max": 150,
        "default": 100,
        "unit": "%",
        "step": 1
      },
      "rValues": {
        "label": "Taille des pourcentages",
        "min": 60,
        "max": 150,
        "default": 100,
        "unit": "%",
        "step": 1
      },
      "rNoteSize": {
        "label": "Taille du texte de la note",
        "min": 18,
        "max": 36,
        "default": 21,
        "unit": "px",
        "step": 1
      },
      "rNoteGap": {
        "label": "Espace classement → note",
        "min": 0,
        "max": 100,
        "default": 66,
        "unit": "px",
        "step": 1
      },
      "rNoteFooterGap": {
        "label": "Espace note → bandeau (minimum)",
        "min": 0,
        "max": 100,
        "default": 0,
        "unit": "px",
        "step": 1
      }
    },
    "defaults": {
      "rankKind": "brands",
      "rankPeriod": "last_month",
      "rankCategory": "all",
      "rankLogo": true,
      "rankBars": true,
      "rankRowBg": true,
      "rankGray": "#F6F6F6",
      "rankOrange": "#FF5908",
      "rankDecor": true,
      "rankNote": true,
      "rankNoteText": "NB : ces statistiques concernent uniquement Moto-Scoot.tn, sur la base des modèles disponibles sur le site."
    },
    "filters": {
      "kind": [
        "brands",
        "models"
      ],
      "category": [
        "all",
        "scooter",
        "moto"
      ],
      "period": [
        "today",
        "yesterday",
        "7days",
        "30days",
        "90days",
        "current_week",
        "last_week",
        "current_month",
        "last_month",
        "specific",
        "current_year",
        "last_year",
        "custom"
      ],
      "specific_month_format": "YYYY-MM",
      "custom_date_format": "YYYY-MM-DD",
      "limit": 10,
      "timezone": "Africa/Tunis"
    },
    "titles": {
      "brands": [
        "TOP 10 DES MARQUES",
        "LES PLUS CONSULTÉES"
      ],
      "models": [
        "TOP 10 DES MODÈLES",
        "LES PLUS CONSULTÉS"
      ],
      "weights": [
        400,
        900
      ],
      "same_size": true,
      "alignment": "left",
      "logo_position": "top_right"
    },
    "ranking": {
      "metric": "consultations des modèles sur Moto-Scoot.tn, pas ventes ni parts de marché",
      "aggregation": "models: par identifiant modèle stable; brands: somme des consultations des modèles éligibles par identifiant marque stable",
      "percentage_formula": "100*group_consultations/total_consultations_for_same_eligible_scope_before_top10",
      "denominator": "tous les groupes éligibles pour la même période et catégorie, pas seulement les dix premiers",
      "sort": "count DESC puis identifiant stable ASC (déterministe)",
      "max_rows": 10,
      "rounding": "affichage 1 décimale, virgule française; ne pas renormaliser à 100%",
      "eligible_scope": "modèles disponibles sur le site selon le statut métier existant; vérifier la règle historique avec le code et documenter le choix",
      "row_layout": "rang orange rond + nom gras noir + barre optionnelle + pourcentage orange foncé à droite",
      "name_scaling": "rBrandNames/rModelNames agit sur le nom, rang et hauteur du bloc; préserver hauteur nécessaire au pourcentage indépendant",
      "bar_min_content_width": 620,
      "bar_axis": "max(20,ceil(max(percentage)/10)*10)",
      "row_min_height_alert": 43,
      "row_max_base_height_by_canvas": {
        "1920": 146,
        "other": 110
      },
      "font_min_px": {
        "title": 25,
        "period": 19,
        "rank": 15,
        "name": 18,
        "percentage": 24
      }
    },
    "note": {
      "position": "après dernière ligne, avant bandeau",
      "weight": 400,
      "align": "center",
      "max_lines": 2,
      "min_font_px": 18,
      "line_height_factor": 1.28,
      "reserve_space_before_rows": true,
      "avoid_truncation": "block if content does not fit within two lines at minimum size"
    },
    "non_validated_formats": [
      "is",
      "fs",
      "tp",
      "ts"
    ],
    "format_note": "Les quatre formats verticaux utilisent les réglages généraux et les Safe Zones par défaut; aucun preset Statistics vertical spécifique n’a été validé. Préserver les alertes et permettre réglage manuel."
  },
  "versus": {
    "template_version": "2.5.1",
    "presets": {
      "ip": {
        "safe": true,
        "controls": {
          "title": 96,
          "photo": 112,
          "vs": 77,
          "gap": 13,
          "val": 88,
          "label": 82,
          "radius": 21,
          "top": 33,
          "inter": 0,
          "pad": 18,
          "fs": 82
        }
      },
      "fp": {
        "safe": true,
        "controls": {
          "title": 96,
          "photo": 112,
          "vs": 77,
          "gap": 13,
          "val": 88,
          "label": 82,
          "radius": 21,
          "top": 33,
          "inter": 0,
          "pad": 18,
          "fs": 82
        }
      },
      "is": {
        "safe": true,
        "controls": {
          "title": 96,
          "photo": 112,
          "vs": 77,
          "gap": 13,
          "val": 88,
          "label": 82,
          "radius": 21,
          "top": 33,
          "inter": 0,
          "pad": 18,
          "fs": 82
        }
      },
      "fs": {
        "safe": true,
        "controls": {
          "title": 96,
          "photo": 112,
          "vs": 77,
          "gap": 13,
          "val": 88,
          "label": 82,
          "radius": 21,
          "top": 33,
          "inter": 0,
          "pad": 18,
          "fs": 82
        }
      },
      "tp": {
        "safe": false,
        "controls": {
          "title": 117,
          "photo": 130,
          "vs": 77,
          "gap": 19,
          "val": 114,
          "label": 98,
          "radius": 21,
          "top": 80,
          "inter": 0,
          "pad": 28,
          "fs": 76
        }
      },
      "ts": {
        "safe": true,
        "controls": {
          "title": 96,
          "photo": 112,
          "vs": 77,
          "gap": 13,
          "val": 88,
          "label": 82,
          "radius": 21,
          "top": 33,
          "inter": 0,
          "pad": 18,
          "fs": 82
        }
      },
      "i34": {
        "safe": true,
        "controls": {
          "title": 96,
          "photo": 112,
          "vs": 77,
          "gap": 13,
          "val": 88,
          "label": 82,
          "radius": 21,
          "top": 33,
          "inter": 0,
          "pad": 18,
          "fs": 82
        }
      }
    },
    "controls": {
      "title": {
        "label": "Taille du titre",
        "min": 65,
        "max": 130,
        "default": 96,
        "unit": "%",
        "step": 1
      },
      "photo": {
        "label": "Taille des photos",
        "min": 65,
        "max": 130,
        "default": 112,
        "unit": "%",
        "step": 1
      },
      "vs": {
        "label": "Taille du badge VS",
        "min": 60,
        "max": 130,
        "default": 77,
        "unit": "%",
        "step": 1
      },
      "gap": {
        "label": "Espacement des lignes",
        "min": 4,
        "max": 24,
        "default": 13,
        "unit": "px",
        "step": 1
      },
      "val": {
        "label": "Taille des valeurs",
        "min": 70,
        "max": 130,
        "default": 88,
        "unit": "%",
        "step": 1
      },
      "label": {
        "label": "Taille des caractéristiques",
        "min": 70,
        "max": 130,
        "default": 82,
        "unit": "%",
        "step": 1
      },
      "radius": {
        "label": "Arrondi des lignes",
        "min": 0,
        "max": 36,
        "default": 21,
        "unit": "px",
        "step": 1
      },
      "top": {
        "label": "Décalage vertical du bloc",
        "min": 0,
        "max": 80,
        "default": 33,
        "unit": "px",
        "step": 1
      }
    },
    "defaults": {
      "category": "SCOOTER",
      "headline": "LE MATCH",
      "subtitle": true,
      "year": true,
      "highlight": true,
      "gray": "#F6F6F6",
      "orange": "#FF5908",
      "rowStyle": "full",
      "dividers": false,
      "decor": true,
      "enabled_spec_keys": [
        "cc",
        "power_ch",
        "torque_nm",
        "weight_kg",
        "fuel_l_100km",
        "price_tnd"
      ],
      "source_A": "catalog",
      "source_B": "catalog"
    },
    "categories": [
      "SCOOTER",
      "MOTO"
    ],
    "source_modes": [
      "catalog",
      "manual"
    ],
    "mixed_sources_allowed": true,
    "catalog_fields_read_only": true,
    "manual_edits_never_write_catalog": true,
    "allow_swap": true,
    "allow_blank_manual": true,
    "allow_restore_manual_draft": true,
    "prevent_same_catalog_id": true,
    "photos": {
      "original_assets": true,
      "contain_no_crop_no_distortion": true,
      "manual_upload_types": [
        "image/png",
        "image/jpeg",
        "image/webp"
      ],
      "load_and_decode_before_export": true,
      "missing_photo": "block export",
      "cors": "same origin or authorized CORS; never bypass access controls"
    },
    "specs": [
      {
        "key": "cc",
        "label": "Cylindrée",
        "display_unit": "cc",
        "icon": "piston",
        "comparison": "neutral",
        "enabled": true
      },
      {
        "key": "power_ch",
        "label": "Puissance",
        "display_unit": "ch",
        "icon": "lightning",
        "comparison": "higher",
        "enabled": true
      },
      {
        "key": "torque_nm",
        "label": "Couple",
        "display_unit": "Nm",
        "icon": "torque_gauge",
        "comparison": "higher",
        "enabled": true
      },
      {
        "key": "weight_kg",
        "label": "Poids",
        "display_unit": "kg",
        "icon": "weight",
        "comparison": "lower_if_same_basis",
        "enabled": true
      },
      {
        "key": "fuel_l_100km",
        "label": "Consommation",
        "display_unit": "L/100",
        "icon": "fuel_pump",
        "comparison": "lower_if_same_protocol",
        "enabled": true
      },
      {
        "key": "price_tnd",
        "label": "Prix neuf",
        "display_unit": "DT",
        "icon": "price_tag",
        "comparison": "lower_if_same_basis",
        "enabled": true
      }
    ],
    "input_normalization": {
      "cc": [
        "cc",
        "cm3",
        "cm³"
      ],
      "fuel_l_100km": [
        "L/100",
        "L/100 km",
        "L/100 KM"
      ],
      "locale_decimal": ",",
      "unknown": "N.C. sans unité",
      "stored_numeric_units_unchanged": true,
      "manual_comparison": "normalize validated numeric values; no highlight for weight, consumption or price without matching basis metadata"
    },
    "layout": {
      "column_width_fractions": [
        0.31,
        0.38,
        0.31
      ],
      "photo_badge": "orange circle white VS",
      "row_style_options": [
        "full",
        "center"
      ],
      "value_weight": 800,
      "unit_weight": 500,
      "label_weight": 700,
      "unit_font_ratio": 0.54,
      "unit_min_font_px": 18,
      "value_min_font_px": 26,
      "label_min_font_px": 20,
      "row_min_height_px": 62,
      "same_value_font_size_both_sides": true,
      "icons_native_canvas": true,
      "row_comparison_color": "#C74200",
      "equal_or_unknown": "neutral",
      "displacement_top_additive": true
    }
  },
  "data_contracts": {
    "catalog": {
      "method": "catalog({category})",
      "transport": "existing authenticated service or same-origin admin API; discover exact route",
      "request": {
        "category": "SCOOTER | MOTO"
      },
      "response_shape": {
        "models": [
          {
            "id": "string stable",
            "brand": "string",
            "model": "string",
            "year": "string | null",
            "category": "SCOOTER | MOTO",
            "image": "authorized URL | null",
            "specs": {
              "cc": "positive number | null",
              "power_ch": "positive number | null",
              "torque_nm": "positive number | null",
              "weight_kg": "positive number | null",
              "fuel_l_100km": "positive number | null",
              "price_tnd": "positive number | null"
            },
            "weight_basis": "string | null",
            "fuel_protocol": "string | null",
            "price_basis": "string | null",
            "updated_at": "ISO datetime | null"
          }
        ]
      },
      "notes": [
        "Prototype also accepts raw array and maps category casing; normalize real model fields in one adapter.",
        "Fetch all eligible results using existing pagination or server search, do not silently use only first page.",
        "Preserve original measurement bases; do not guess unavailable specs or price.",
        "Missing image is visible error, not invented image."
      ]
    },
    "rankings": {
      "method": "rankings(query)",
      "transport": "existing authenticated analytics service; extend with minimal read-only aggregation if needed",
      "request_shape": {
        "kind": "brands | models",
        "period": "one of statistics.filters.period",
        "month": "YYYY-MM when specific",
        "from": "YYYY-MM-DD when custom",
        "to": "YYYY-MM-DD when custom",
        "category": "all | scooter | moto",
        "timezone": "Africa/Tunis",
        "limit": 10
      },
      "prototype_response_shape": {
        "periodLabel": "string",
        "items": [
          {
            "label": "string",
            "percentage": "number 0..100"
          }
        ]
      },
      "recommended_response_additions": {
        "periodStart": "ISO datetime inclusive",
        "periodEndExclusive": "ISO datetime exclusive",
        "totalConsultations": "nonnegative integer",
        "generatedAt": "ISO datetime",
        "items_fields": {
          "id": "stable string",
          "count": "positive integer"
        }
      },
      "server_rules": [
        "Use authoritative consultation metric already used by admin. Verify event semantics, bot/internal filters and deduplication policy rather than inventing one.",
        "Resolve dates on server in Africa/Tunis; use inclusive local start and exclusive next-day boundary; calendar weeks start Monday if existing conventions agree.",
        "For partial current periods use actual available data through now; clearly label interval.",
        "Validate permission, filters and dates; group before top ten; use actual denominator and retain precision.",
        "No rows when total is zero. Reject invalid percentages; allow display rounding only.",
        "Prevent race conditions when switching filters; ignore stale responses; no silent fixture fallback."
      ]
    },
    "errors": {
      "loading": "explicit",
      "empty": "explicit, no fake rows",
      "401_403": "existing auth flow",
      "network": "retry action with clear error",
      "invalid_response": "block affected export",
      "missing_data": "N.C. for individual spec, block export for missing required source/name/photo or ranking",
      "secrets": "never expose credentials or raw analytics events to client"
    }
  },
  "rendering": {
    "engine": "Canvas 2D",
    "no_svg_poster": true,
    "no_html_screenshot_export": true,
    "reference_functions": [
      "drawStats",
      "drawVersus",
      "footerPlan",
      "paintFooter",
      "drawSpecPair",
      "drawSpecLabel",
      "specIcon",
      "text",
      "rect",
      "contain"
    ],
    "render_reference": "Use attached HTML source formulas as reference, extract pure layout functions and measureText with same font metrics. Separate state/geometry from rendering. Recompute after every state update, image/font decode.",
    "output_dimensions": "exact selected format pixels; CSS preview scales only",
    "validation": "layout geometry, text measured widths, min fonts, required data, loading, overlaps, note and banner bounds",
    "export_png": "canvas.toBlob(image/png) preferred; no guides or UI; white background",
    "export_json": "versioned configuration and current data snapshot; include source identifiers and filter/preset settings; exclude credentials/raw analytics/private fields; do not serialize binary photo data by default",
    "file_names": "moto-scoot-{statistics|versus}-{format}-{period_or_model_slug}.png/.json",
    "no_automatic_social_publication": true
  },
  "production_fixes": [
    "Replace prototype global DOM state and delayed preset callbacks with explicit per-module/per-format drafts; preserve edits during session.",
    "Do not treat prototype samples as real data; no reference October option in production.",
    "Normalize manual units before numeric comparison and formatting; no duplicated suffix.",
    "Handle async catalog/images/rankings safely; do not allow stale export.",
    "Keep manual safe-zone warnings separate from blocking errors.",
    "Validate full content bounds with actual fonts and data; if a preset becomes too tight, report it rather than silently changing preset defaults."
  ],
  "acceptance_tests": [
    "Every control default and range matches this JSON; preset reloading and reset are deterministic.",
    "7 formats × 2 modules; validate default and manual/automatic safe modes; warnings expected for intentional manual overrides.",
    "Statistics ip/fp: note 21 px, margins 134/77/90/90; i34: note 25 px, margins 156/72/70/70; banner 77%.",
    "Versus tp: 117/130/77/19/114/98/21/80, footer 0/28/76, margins 123/182/126/180; other formats recover standard preset.",
    "No cross-module preset contamination; shared manual margins by format only.",
    "Top10 fixture with top 10 <100%, tie, <10 groups, zero, invalid/empty response, category and date filters, timezone boundaries.",
    "Catalog/copy/manual/mixed/swap/restore/search, same-id prevention, missing data, price/weight/fuel incompatible basis and unit suffix normalization.",
    "Visual regression using source prototype and attached TikTok reference; use actual available fonts and legal data fixtures.",
    "PNG pixel sizes, no guides, no clipping, original photos not distorted. JSON valid, no secrets.",
    "Run repository lint/typecheck/unit/integration/build and report actual outcomes; do not claim real API connection until verified."
  ]
} as const;

export type StudioSpec = typeof STUDIO_SPEC;

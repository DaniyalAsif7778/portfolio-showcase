export type TrafficType = "internal" | "external";

export type AnalyticsEventName =
  | "page_view"
  | "section_view"
  | "scroll_depth"
  | "navigation_click"
  | "outbound_click"
  | "project_detail_view"
  | "project_cta_click"
  | "project_media_interaction"
  | "project_timeline_phase_select"
  | "cv_download_click"
  | "linkedin_click"
  | "github_profile_click"
  | "email_click"
  | "profile_page_view"
  | "contact_form_view"
  | "contact_form_start"
  | "contact_form_submit_attempt"
  | "contact_form_success"
  | "contact_form_error"
  | "contact_form_rate_limited"
  | "feedback_widget_open"
  | "feedback_form_start"
  | "feedback_submit_attempt"
  | "feedback_submit_success"
  | "feedback_submit_error"
  | "feedback_rate_limited";

type EmptyParameters = Record<string, never>;

export interface AnalyticsEventParameters {
  page_view: {
    page_location: string;
    page_path: string;
    page_title: string;
    page_referrer: string;
  };
  section_view: { section_id: string; section_name: string };
  scroll_depth: { depth_percent: 25 | 50 | 75 | 90 };
  navigation_click: { link_type: string; link_text: string };
  outbound_click: {
    link_type: string;
    link_domain: string;
    link_text: string;
  };
  project_detail_view: {
    project_name: string;
    project_slug: string;
    project_category?: string;
  };
  project_cta_click: {
    project_name: string;
    project_slug: string;
    cta_type: "live_demo" | "github_repo";
    link_domain: string;
  };
  project_media_interaction: {
    project_name: string;
    project_slug: string;
    media_type: "image" | "video";
    media_action: string;
  };
  project_timeline_phase_select: {
    project_name: string;
    project_slug: string;
    phase_index: number;
  };
  cv_download_click: { link_domain: string; link_text: string };
  linkedin_click: { link_domain: string; link_text: string };
  github_profile_click: { link_domain: string; link_text: string };
  email_click: { link_type: "mailto"; link_text: string };
  profile_page_view: EmptyParameters;
  contact_form_view: EmptyParameters;
  contact_form_start: EmptyParameters;
  contact_form_submit_attempt: { has_attachment: boolean };
  contact_form_success: EmptyParameters;
  contact_form_error: { error_category: "attachment_read" | "email_delivery" };
  contact_form_rate_limited: EmptyParameters;
  feedback_widget_open: EmptyParameters;
  feedback_form_start: EmptyParameters;
  feedback_submit_attempt: EmptyParameters;
  feedback_submit_success: EmptyParameters;
  feedback_submit_error: { error_category: "email_delivery" };
  feedback_rate_limited: EmptyParameters;
}

export type AnalyticsConsent = "granted" | "denied" | "unknown";

export interface AnalyticsDataLayerEvent {
  event: "portfolio_analytics_event";
  event_name: AnalyticsEventName;
  traffic_type: TrafficType;
  page_path: string;
  page_title: string;
  [parameter: string]: string | number | boolean;
}

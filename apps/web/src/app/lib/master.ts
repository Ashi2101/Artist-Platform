import { apiRequest } from "./api";

export interface MasterItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface MasterListResponse {
  items: MasterItem[];
}

export interface LocationItem {
  id: string;
  country: string;
  state: string;
  city: string;
  locality: string | null;
}

export interface LocationListResponse {
  items: LocationItem[];
}

export function listCategories() {
  return apiRequest<MasterListResponse>("/api/master/categories");
}

export function listServices() {
  return apiRequest<MasterListResponse>("/api/master/services");
}

export function listExpertise() {
  return apiRequest<MasterListResponse>("/api/master/expertise");
}

export function listLocations() {
  return apiRequest<LocationListResponse>("/api/master/locations");
}
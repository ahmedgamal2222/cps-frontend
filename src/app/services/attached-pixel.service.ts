import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment.development';

export interface AttachedPixel {
  id: number;
  formId: number;
  pixelType: string;
  displayName?: string;
  pixelCode: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
  notes?: string;
}

export interface CreatePixelRequest {
  pixelType: string;
  displayName?: string;
  pixelCode: string;
  isActive?: boolean;
  notes?: string;
}

@Injectable({ providedIn: 'root' })
export class AttachedPixelService {
  private baseUrl = environment.API_URL;

  constructor(private http: HttpClient) {}

  getFormPixels(formId: number): Observable<any> {
    return this.http.get(`${this.baseUrl}coaching-forms/${formId}/pixels`);
  }

  getPixel(formId: number, pixelId: number): Observable<any> {
    return this.http.get(`${this.baseUrl}coaching-forms/${formId}/pixels/${pixelId}`);
  }

  createPixel(formId: number, data: CreatePixelRequest): Observable<any> {
    return this.http.post(`${this.baseUrl}coaching-forms/${formId}/pixels`, data);
  }

  updatePixel(formId: number, pixelId: number, data: Partial<CreatePixelRequest>): Observable<any> {
    return this.http.put(`${this.baseUrl}coaching-forms/${formId}/pixels/${pixelId}`, data);
  }

  deletePixel(formId: number, pixelId: number): Observable<any> {
    return this.http.delete(`${this.baseUrl}coaching-forms/${formId}/pixels/${pixelId}`);
  }

  togglePixel(formId: number, pixelId: number): Observable<any> {
    return this.http.patch(`${this.baseUrl}coaching-forms/${formId}/pixels/${pixelId}/toggle`, {});
  }
}

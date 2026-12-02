import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiUrl } from '../../core/http/api';
import { Item, ResourceKey } from './resource-schemas';

/** Staff-side calls for the catalogue and picture uploads. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  list(resource: ResourceKey): Observable<Item[]> {
    return this.http.get<Item[]>(apiUrl(`/admin/catalogue/${resource}`));
  }

  create(resource: ResourceKey, body: Item): Observable<Item> {
    return this.http.post<Item>(apiUrl(`/admin/catalogue/${resource}`), body);
  }

  update(resource: ResourceKey, id: string, body: Item): Observable<Item> {
    return this.http.put<Item>(apiUrl(`/admin/catalogue/${resource}/${encodeURIComponent(id)}`), body);
  }

  remove(resource: ResourceKey, id: string): Observable<void> {
    return this.http.delete<void>(apiUrl(`/admin/catalogue/${resource}/${encodeURIComponent(id)}`));
  }

  upload(file: File): Observable<{ id: string; width: number; height: number }> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<{ id: string; width: number; height: number }>(apiUrl('/admin/media'), form);
  }
}

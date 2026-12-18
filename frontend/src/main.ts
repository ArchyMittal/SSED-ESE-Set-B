import { Component } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';

interface MenuItem {
  id: number;
  name: string;
  price: number;
}

interface OrderRecord {
  orderId: string;
  itemName: string;
  price: number;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule],
  template: `
    <main class="page-shell">
      <header class="hero-banner">
        <div class="hero-top">
          <div class="brand-lockup">
            <span class="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 11h18"/>
                <path d="M5 11a7 7 0 0 1 14 0"/>
                <path d="M12 4V2"/>
                <path d="M4 15h16l-1.5 4.5a1.5 1.5 0 0 1-1.42 1.02H6.92A1.5 1.5 0 0 1 5.5 19.5L4 15z"/>
              </svg>
            </span>
            <div>
              <span class="brand-kicker">Fresh Campus Kitchen</span>
              <h1 class="brand-title">Campus Eats</h1>
            </div>
          </div>

          <div class="status-pill" [class.online]="apiHealthy === true" [class.offline]="apiHealthy === false">
            <span class="status-dot" aria-hidden="true"></span>
            <span>{{ apiHealthy === true ? 'API Online' : apiHealthy === false ? 'API Offline' : 'Checking API...' }}</span>
          </div>
        </div>

        <p class="hero-subtitle">
          Browse today's counter specials and submit instant kitchen orders backed by the Spring Boot service.
        </p>
      </header>

      <div class="toolbar">
        <div>
          <h2 class="section-heading">Today's Menu</h2>
          <p class="section-caption">{{ menu.length }} items ready for pickup</p>
        </div>
        <button type="button" class="refresh-btn" (click)="loadAll()">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="23 4 23 10 17 10"/>
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
          </svg>
          Refresh Menu
        </button>
      </div>

      <div *ngIf="message" class="feedback-banner" [class.error]="isError" role="status">
        <span class="feedback-left">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10"/>
            <path *ngIf="!isError" d="m9 12 2 2 4-4"/>
            <path *ngIf="isError" d="M12 8v4m0 4h.01"/>
          </svg>
          <span>{{ message }}</span>
        </span>
        <button type="button" class="dismiss-btn" (click)="message = ''">Dismiss</button>
      </div>

      <section *ngIf="menu.length > 0; else emptyTpl" class="menu-grid">
        <article *ngFor="let item of menu" class="menu-card">
          <div>
            <div class="card-accent"></div>
            <div class="card-meta">
              <span class="tag-badge">{{ categoryFor(item.id) }}</span>
              <span class="item-code">ITEM #0{{ item.id }}</span>
            </div>
            <h3 class="dish-name">{{ item.name }}</h3>
            <p class="dish-desc">{{ descriptionFor(item.id) }}</p>
          </div>

          <div class="card-footer">
            <div>
              <span class="price-label">Price</span>
              <strong class="price-tag">INR {{ item.price }}</strong>
            </div>
            <button
              type="button"
              class="order-btn"
              [disabled]="orderingId === item.id"
              (click)="order(item)">
              {{ orderingId === item.id ? 'Submitting...' : 'Place Order' }}
            </button>
          </div>
        </article>
      </section>

      <ng-template #emptyTpl>
        <div class="empty-state">
          {{ isError ? 'Unable to load menu items from the backend service.' : 'Loading menu items...' }}
        </div>
      </ng-template>

      <section *ngIf="recentOrders.length > 0" class="history-panel" aria-label="Recent orders">
        <h3 class="history-title">Session Orders</h3>
        <ul class="history-list">
          <li *ngFor="let ord of recentOrders" class="history-item">
            <span><strong>{{ ord.itemName }}</strong> (INR {{ ord.price }})</span>
            <span class="history-id">{{ ord.orderId }}</span>
          </li>
        </ul>
      </section>
    </main>
  `,
})
class AppComponent {
  menu: MenuItem[] = [];
  recentOrders: OrderRecord[] = [];
  message = '';
  isError = false;
  apiHealthy: boolean | null = null;
  orderingId: number | null = null;

  constructor(private http: HttpClient) {
    this.loadAll();
  }

  loadAll() {
    this.http.get<{ status: string }>('/api/health').subscribe({
      next: () => {
        this.apiHealthy = true;
      },
      error: () => {
        this.apiHealthy = false;
      },
    });

    this.http.get<MenuItem[]>('/api/menu').subscribe({
      next: data => {
        this.menu = data;
        if (this.isError) {
          this.message = '';
          this.isError = false;
        }
      },
      error: () => {
        this.isError = true;
        this.message = 'Backend unavailable';
      },
    });
  }

  order(item: MenuItem) {
    this.orderingId = item.id;
    this.http.post<{ message: string; orderId: string }>('/api/orders', { items: [item] }).subscribe({
      next: data => {
        this.isError = false;
        this.message = `${data.message} - ${data.orderId}`;
        this.recentOrders.unshift({
          orderId: data.orderId,
          itemName: item.name,
          price: item.price,
        });
        this.orderingId = null;
      },
      error: () => {
        this.isError = true;
        this.message = 'Could not place order';
        this.orderingId = null;
      },
    });
  }

  categoryFor(id: number): string {
    const labels: Record<number, string> = {
      1: 'Wood-Fired',
      2: 'Grill Special',
      3: 'Chef Classic',
    };
    return labels[id] ?? 'Kitchen Pick';
  }

  descriptionFor(id: number): string {
    const notes: Record<number, string> = {
      1: 'Crisp hand-stretched crust topped with tomato sauce, mozzarella, and basil.',
      2: 'Toasted brioche bun with spiced vegetable patty, cheddar, and house slaw.',
      3: 'Penne tossed in roasted garlic cream sauce, herbs, and aged parmesan.',
    };
    return notes[id] ?? 'Prepared fresh to order at the campus counter.';
  }
}

bootstrapApplication(AppComponent, { providers: [provideHttpClient()] }).catch(console.error);

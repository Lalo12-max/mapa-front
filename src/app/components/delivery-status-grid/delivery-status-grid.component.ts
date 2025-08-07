import { Component, OnInit, OnDestroy, Output, EventEmitter, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SocketService } from '../../services/socket.service';
import { PackageService } from '../../services/package.service';
// PrimeNG imports
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { CardModule } from 'primeng/card';
import { BadgeModule } from 'primeng/badge';
import { TooltipModule } from 'primeng/tooltip';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

@Component({
  selector: 'app-delivery-status-grid',
  standalone: true,
  imports: [
    CommonModule,
    TableModule,
    ButtonModule,
    TagModule,
    CardModule,
    BadgeModule,
    TooltipModule,
    ProgressSpinnerModule
  ],
  template: `
    <p-card header="📊 Estado de Repartidores" styleClass="delivery-status-card">
      <p-table 
        [value]="deliveryStatuses" 
        [loading]="loading"
        [paginator]="true" 
        [rows]="10"
        [showCurrentPageReport]="true"
        currentPageReportTemplate="Mostrando {first} a {last} de {totalRecords} repartidores"
        [rowsPerPageOptions]="[5, 10, 20]"
        styleClass="p-datatable-gridlines"
        [globalFilterFields]="['name', 'id', 'status']">
        
        <ng-template pTemplate="header">
          <tr>
            <th pSortableColumn="name">
              Repartidor <p-sortIcon field="name"></p-sortIcon>
            </th>
            <th pSortableColumn="status">
              Estado <p-sortIcon field="status"></p-sortIcon>
            </th>
            <th>Ubicación Actual</th>
            <th pSortableColumn="lastUpdate">
              Última Actualización <p-sortIcon field="lastUpdate"></p-sortIcon>
            </th>
            <th pSortableColumn="assignedPackages">
              Paquetes Asignados <p-sortIcon field="assignedPackages"></p-sortIcon>
            </th>
            <th>Acciones</th>
          </tr>
        </ng-template>
        
        <ng-template pTemplate="body" let-delivery>
          <tr>
            <td>
              <div class="delivery-info">
                <strong>{{delivery.name}}</strong>
                <small>ID: {{delivery.id}}</small>
              </div>
            </td>
            <td>
              <p-tag 
                [value]="getStatusText(delivery.status)"
                [severity]="getStatusSeverity(delivery.status)"
                [icon]="getStatusIcon(delivery.status)">
              </p-tag>
            </td>
            <td class="location-cell">
              <div *ngIf="delivery.currentLocation; else noLocation">
                <small class="location-coords">
                  {{delivery.currentLocation.lat?.toFixed(4)}}, {{delivery.currentLocation.lng?.toFixed(4)}}
                </small>
              </div>
              <ng-template #noLocation>
                <span class="no-location">Sin ubicación</span>
              </ng-template>
            </td>
            <td>
              <span *ngIf="delivery.lastUpdate; else noUpdate" class="last-update">
                {{delivery.lastUpdate | date:'dd/MM/yy HH:mm'}}
              </span>
              <ng-template #noUpdate>
                <span class="no-update">Nunca</span>
              </ng-template>
            </td>
            <td class="packages-count">
              <p-badge 
                [value]="delivery.assignedPackages || 0" 
                [severity]="delivery.assignedPackages > 0 ? 'info' : 'secondary'">
              </p-badge>
            </td>
            <td>
              <p-button 
                label="Asignar"
                icon="pi pi-plus"
                size="small"
                severity="success"
                [disabled]="delivery.status === 'busy'"
                (onClick)="showAssignModal(delivery.id, delivery.name)"
                pTooltip="Asignar paquetes a este repartidor">
              </p-button>
            </td>
          </tr>
        </ng-template>
        
        <ng-template pTemplate="emptymessage">
          <tr>
            <td colspan="6" class="text-center">
              <div class="empty-state">
                <i class="pi pi-users" style="font-size: 3rem; color: #ccc;"></i>
                <p>No hay repartidores registrados</p>
              </div>
            </td>
          </tr>
        </ng-template>
        
        <ng-template pTemplate="loadingbody">
          <tr>
            <td colspan="6" class="text-center">
              <div class="loading-state">
                <p-progressSpinner [style]="{'width': '50px', 'height': '50px'}"></p-progressSpinner>
                <p>Cargando repartidores...</p>
              </div>
            </td>
          </tr>
        </ng-template>
      </p-table>
    </p-card>
  `,
  styles: [`
    .delivery-status-card ::ng-deep .p-card-header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      font-weight: bold;
    }
    
    /* Colores alternados para las filas */
    ::ng-deep .p-datatable .p-datatable-tbody > tr:nth-child(even) {
      background-color: #f8f9fa;
    }
    
    ::ng-deep .p-datatable .p-datatable-tbody > tr:nth-child(odd) {
      background-color: #ffffff;
    }
    
    ::ng-deep .p-datatable .p-datatable-tbody > tr:hover {
      background-color: #e3f2fd !important;
      transition: background-color 0.2s ease;
    }
    
    /* Header con color de fondo */
    ::ng-deep .p-datatable .p-datatable-thead > tr > th {
      background-color: #f1f3f4;
      border-bottom: 2px solid #dee2e6;
      font-weight: 600;
      color: #495057;
    }
    
    .delivery-info strong {
      display: block;
      color: #333;
      font-size: 14px;
    }
    
    .delivery-info small {
      color: #666;
      font-size: 12px;
    }
    
    .location-coords {
      font-family: 'Courier New', monospace;
      background: #e8f4f8;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 11px;
      color: #0277bd;
      border: 1px solid #b3e5fc;
    }
    
    .no-location, .no-update {
      color: #999;
      font-style: italic;
      font-size: 12px;
    }
    
    .last-update {
      font-size: 12px;
      color: #666;
    }
    
    .packages-count {
      text-align: center;
    }
    
    .empty-state {
      padding: 40px;
      text-align: center;
      color: #666;
    }
    
    .empty-state p {
      margin-top: 10px;
      font-size: 14px;
    }
    
    .loading-state {
      padding: 40px;
      text-align: center;
      color: #666;
    }
    
    .loading-state p {
      margin-top: 15px;
      font-size: 14px;
    }
    
    /* Bordes y separadores */
    ::ng-deep .p-datatable .p-datatable-tbody > tr > td {
      border-bottom: 1px solid #e9ecef;
      padding: 12px;
    }
    
    ::ng-deep .p-button-small {
      padding: 0.375rem 0.75rem;
      font-size: 0.875rem;
    }
    
    /* Mejoras adicionales para consistencia visual */
    ::ng-deep .p-datatable {
      border: 1px solid #dee2e6;
      border-radius: 8px;
      overflow: hidden;
    }
    
    @media (max-width: 768px) {
      .delivery-info strong {
        font-size: 12px;
      }
      
      .delivery-info small {
        font-size: 10px;
      }
      
      .location-coords {
        font-size: 10px;
      }
    }
  `]
})
export class DeliveryStatusGridComponent implements OnInit, OnDestroy {
  @Output() assignPackages = new EventEmitter<{deliveryId: number, deliveryName: string}>();
  
  deliveryStatuses: any[] = [];
  loading = true;
  private locationUpdateSubscription: any;

  constructor(
    private socketService: SocketService,
    private packageService: PackageService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.socketService.joinAsAdmin();
    this.loadDeliveryStatuses();
    this.listenToLocationUpdates();
  }

  private loadDeliveryStatuses(): void {
    this.loading = true;
    this.packageService.getDeliveries().subscribe({
      next: (deliveries: any[]) => {
        console.log('🚚 Repartidores cargados desde API:', deliveries);
        
        this.deliveryStatuses = deliveries.map((delivery: any) => ({
          ...delivery,
          status: delivery.status || 'available',
          currentLocation: null,
          lastUpdate: null,
          assignedPackages: 0
        }));
        
        this.loadPackageCounts();
        this.loadInitialLocations();
        this.loading = false;
      },
      error: (error: any) => {
        console.error('Error cargando deliveries:', error);
        this.loading = false;
      }
    });
  }

  private loadInitialLocations(): void {
    this.packageService.getLatestDeliveryLocations().subscribe({
      next: (locations: any[]) => {
        console.log('📍 Ubicaciones iniciales cargadas:', locations);
        
        locations.forEach((location: any) => {
          const deliveryIndex = this.deliveryStatuses.findIndex(
            delivery => delivery.id === location.delivery_person_id
          );
          
          if (deliveryIndex >= 0) {
            let lat, lng;
            if (location.location && location.location.coordinates) {
              lng = location.location.coordinates[0];
              lat = location.location.coordinates[1];
            }
            
            this.deliveryStatuses[deliveryIndex] = {
              ...this.deliveryStatuses[deliveryIndex],
              currentLocation: lat && lng ? { lat, lng } : null,
              lastUpdate: location.timestamp ? new Date(location.timestamp) : null
            };
          }
        });
        
        this.cdr.detectChanges();
      },
      error: (error: any) => {
        console.error('❌ Error cargando ubicaciones iniciales:', error);
      }
    });
  }

  private loadPackageCounts(): void {
    this.packageService.getPackages().subscribe({
      next: (packages: any[]) => {
        this.deliveryStatuses.forEach((delivery: any) => {
          delivery.assignedPackages = packages.filter(
            (pkg: any) => pkg.delivery_person_id === delivery.id && pkg.status !== 'delivered'
          ).length;
        });
      },
      error: (error: any) => {
        console.error('Error cargando packages:', error);
      }
    });
  }

  private listenToLocationUpdates(): void {
    this.locationUpdateSubscription = this.socketService.onLocationUpdate().subscribe((locationData) => {
      this.updateDeliveryStatus(locationData);
    });
  }

  private updateDeliveryStatus(locationData: any): void {
    console.log('🔄 RECIBIENDO actualización de ubicación:', locationData);
    
    const deliveryIndex = this.deliveryStatuses.findIndex(
      delivery => delivery.id === locationData.deliveryId
    );
    
    if (deliveryIndex >= 0) {
      this.deliveryStatuses[deliveryIndex] = {
        ...this.deliveryStatuses[deliveryIndex],
        status: 'working',
        currentLocation: {
          lat: locationData.latitude,
          lng: locationData.longitude
        },
        lastUpdate: new Date(locationData.timestamp || Date.now())
      };
      
      this.cdr.detectChanges();
    }
  }

  getStatusSeverity(status: string): 'success' | 'info' | 'warning' | 'danger' {
    switch(status) {
      case 'available':
      case 'working':
        return 'success';
      case 'busy':
        return 'danger';
      default:
        return 'warning';
    }
  }

  getStatusIcon(status: string): string {
    switch(status) {
      case 'available':
        return 'pi pi-check-circle';
      case 'busy':
        return 'pi pi-times-circle';
      case 'working':
        return 'pi pi-truck';
      default:
        return 'pi pi-question-circle';
    }
  }

  getStatusText(status: string): string {
    switch(status) {
      case 'available':
        return 'Disponible';
      case 'busy':
        return 'Ocupado';
      case 'working':
        return 'Trabajando';
      default:
        return 'Desconectado';
    }
  }

  showAssignModal(deliveryId: number, deliveryName: string): void {
    this.assignPackages.emit({ deliveryId, deliveryName });
  }

  ngOnDestroy(): void {
    if (this.locationUpdateSubscription) {
      this.locationUpdateSubscription.unsubscribe();
    }
  }
}
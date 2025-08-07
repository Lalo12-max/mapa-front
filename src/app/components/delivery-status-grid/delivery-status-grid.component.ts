import { Component, OnInit, OnDestroy, Output, EventEmitter, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SocketService } from '../../services/socket.service';
import { PackageService } from '../../services/package.service';

@Component({
  selector: 'app-delivery-status-grid',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="delivery-grid">
      <h3>📊 Estado de Repartidores</h3>
      <div class="grid-container">
        <table class="status-table">
          <thead>
            <tr>
              <th>Repartidor</th>
              <th>Estado</th>
              <th>Ubicación Actual</th>
              <th>Última Actualización</th>
              <th>Paquetes Asignados</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let delivery of deliveryStatuses">
              <td>
                <div class="delivery-info">
                  <strong>{{delivery.name}}</strong>
                  <small>ID: {{delivery.id}}</small>
                </div>
              </td>
              <td>
                <span [class]="getStatusClass(delivery.status)">
                  {{getStatusText(delivery.status)}}
                </span>
              </td>
              <td class="location-cell">
                <div *ngIf="delivery.currentLocation; else noLocation">
                  <small>{{delivery.currentLocation.lat?.toFixed(4)}}, {{delivery.currentLocation.lng?.toFixed(4)}}</small>
                </div>
                <ng-template #noLocation>
                  <span class="no-location">Sin ubicación</span>
                </ng-template>
              </td>
              <td>
                <span *ngIf="delivery.lastUpdate; else noUpdate">
                  {{delivery.lastUpdate | date:'short'}}
                </span>
                <ng-template #noUpdate>
                  <span class="no-update">Nunca</span>
                </ng-template>
              </td>
              <td class="packages-count">
                <span class="badge">{{delivery.assignedPackages || 0}}</span>
              </td>
              <td>
                <button 
                  (click)="showAssignModal(delivery.id, delivery.name)" 
                  class="btn-assign"
                  [disabled]="delivery.status !== 'working'">
                  📦 Asignar
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        
        <div *ngIf="deliveryStatuses.length === 0" class="no-deliveries">
          <p>No hay repartidores registrados</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .delivery-grid {
      margin: 20px 0;
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    
    .grid-container {
      overflow-x: auto;
    }
    
    .status-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 15px;
    }
    
    .status-table th,
    .status-table td {
      padding: 12px;
      text-align: left;
      border-bottom: 1px solid #ddd;
    }
    
    .status-table th {
      background-color: #f8f9fa;
      font-weight: bold;
      color: #333;
    }
    
    .status-table tr:hover {
      background-color: #f5f5f5;
    }
    
    .delivery-info strong {
      display: block;
    }
    
    .delivery-info small {
      color: #666;
      font-size: 0.8em;
    }
    
    .status-working {
      background-color: #d4edda;
      color: #155724;
      padding: 4px 8px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: bold;
    }
    
    .status-off {
      background-color: #f8d7da;
      color: #721c24;
      padding: 4px 8px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: bold;
    }
    
    .location-cell small {
      font-family: monospace;
      background: #f1f1f1;
      padding: 2px 4px;
      border-radius: 3px;
    }
    
    .no-location, .no-update {
      color: #999;
      font-style: italic;
    }
    
    .packages-count .badge {
      background-color: #007bff;
      color: white;
      padding: 4px 8px;
      border-radius: 50%;
      font-size: 12px;
      font-weight: bold;
    }
    
    .btn-assign {
      background-color: #28a745;
      color: white;
      border: none;
      padding: 6px 12px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
    }
    
    .btn-assign:hover:not(:disabled) {
      background-color: #218838;
    }
    
    .btn-assign:disabled {
      background-color: #6c757d;
      cursor: not-allowed;
    }
    
    .no-deliveries {
      text-align: center;
      padding: 40px;
      color: #666;
      font-style: italic;
    }
  `]
})
export class DeliveryStatusGridComponent implements OnInit, OnDestroy {
  @Output() assignPackages = new EventEmitter<{deliveryId: number, deliveryName: string}>();
  
  deliveryStatuses: any[] = [];
  private locationUpdateSubscription: any;

  constructor(
    private socketService: SocketService,
    private packageService: PackageService,
    private cdr: ChangeDetectorRef  // ✅ ASEGÚRATE de tener esto
  ) {}

  ngOnInit(): void {
    // Unirse al room de admin para recibir actualizaciones
    this.socketService.joinAsAdmin();
    
    this.loadDeliveryStatuses();
    this.listenToLocationUpdates();
  }

  private loadDeliveryStatuses(): void {
    this.packageService.getDeliveries().subscribe({
      next: (deliveries: any[]) => {
        console.log('🚚 Repartidores cargados desde API:', deliveries);
        console.log('🔍 IDs de repartidores:', deliveries.map(d => d.id));
        
        this.deliveryStatuses = deliveries.map((delivery: any) => ({
          ...delivery,
          status: delivery.status || 'available',
          currentLocation: null,
          lastUpdate: null,
          assignedPackages: 0
        }));
        
        this.loadPackageCounts();
        this.loadInitialLocations(); // ✅ AGREGAR ESTA LÍNEA
      },
      error: (error: any) => {
        console.error('Error cargando deliveries:', error);
      }
    });
  }

  // ✅ AGREGAR ESTE MÉTODO NUEVO
  private loadInitialLocations(): void {
    this.packageService.getLatestDeliveryLocations().subscribe({
      next: (locations: any[]) => {
        console.log('📍 Ubicaciones iniciales cargadas:', locations);
        
        locations.forEach((location: any) => {
          const deliveryIndex = this.deliveryStatuses.findIndex(
            delivery => delivery.id === location.delivery_person_id
          );
          
          if (deliveryIndex >= 0) {
            // Extraer coordenadas del campo geometry de PostGIS
            let lat, lng;
            if (location.location && location.location.coordinates) {
              // PostGIS devuelve [lng, lat] en el array coordinates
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
        console.log('✅ Ubicaciones iniciales aplicadas');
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
      
      // ✅ FORZAR detección de cambios
      this.cdr.detectChanges();
      console.log('🔄 Detección de cambios forzada');
    }
  }

  getStatusClass(status: string): string {
    switch(status) {
      case 'available':
        return 'status-working'; // Verde para disponible
      case 'busy':
        return 'status-off'; // Rojo para ocupado
      case 'working':
        return 'status-working'; // Verde para trabajando (compatibilidad)
      default:
        return 'status-off'; // Rojo por defecto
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
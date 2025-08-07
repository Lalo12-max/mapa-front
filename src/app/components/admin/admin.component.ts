import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { SocketService } from '../../services/socket.service';
import { MapComponent } from '../map/map.component';
import { PackageTableComponent } from '../package-table/package-table.component';
import { AddPackageFormComponent } from '../add-package-form/add-package-form.component';
import { DeliveryStatusGridComponent } from '../delivery-status-grid/delivery-status-grid.component';
import { AssignPackageModalComponent } from '../assign-package-modal/assign-package-modal.component';

// PrimeNG imports
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { DialogModule } from 'primeng/dialog';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [
    CommonModule, 
    MapComponent, 
    PackageTableComponent, 
    AddPackageFormComponent,
    DeliveryStatusGridComponent,
    AssignPackageModalComponent,
    // PrimeNG modules
    ButtonModule,
    CardModule,
    DialogModule
  ],
  templateUrl: './admin.component.html',
  styleUrls: ['./admin.component.css']
})
export class AdminComponent implements OnInit, OnDestroy {
  @ViewChild(PackageTableComponent) packageTable!: PackageTableComponent;
  showAddPackageModal = false;
  showAssignModal = false;
  selectedDeliveryId = 0;
  selectedDeliveryName = '';
  deliveryLocations: any[] = [];

  constructor(
    private authService: AuthService,
    private router: Router,
    private socketService: SocketService
  ) {}

  ngOnInit(): void {
    console.log('👨‍💼 Admin panel iniciado');
    
    this.socketService.joinAsAdmin();
    
    this.socketService.onLocationUpdate().subscribe((locationData) => {
      console.log('📍 Nueva ubicación recibida:', locationData);
      this.updateDeliveryLocation(locationData);
    });
  }

  private updateDeliveryLocation(locationData: any): void {
    const existingIndex = this.deliveryLocations.findIndex(
      loc => loc.deliveryId === locationData.deliveryId
    );
    
    if (existingIndex >= 0) {
      this.deliveryLocations[existingIndex] = locationData;
    } else {
      this.deliveryLocations.push(locationData);
    }
  }

  onAssignPackages(data: {deliveryId: number, deliveryName: string}): void {
    this.selectedDeliveryId = data.deliveryId;
    this.selectedDeliveryName = data.deliveryName;
    this.showAssignModal = true;
  }

  onPackagesAssigned(packageIds: number[]): void {
    console.log(`📦 ${packageIds.length} paquetes asignados a ${this.selectedDeliveryName}`);
    this.showAssignModal = false;
    
    // ✅ AGREGAR: También refrescar después de asignar paquetes
    if (this.packageTable) {
      this.packageTable.loadPackages();
    }
  }

  onPackageAdded(packageData: any): void {
    console.log('📦 Paquete agregado:', packageData);
    this.showAddPackageModal = false;
    
    // ✅ AGREGAR: Refrescar la tabla de paquetes
    if (this.packageTable) {
      this.packageTable.loadPackages();
    }
  }

  closeModal(event: Event): void {
    if (event.target === event.currentTarget) {
      this.showAddPackageModal = false;
    }
  }

  logout(): void {
    console.log('👋 Admin cerrando sesión');
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  ngOnDestroy(): void {
    console.log('🛑 Admin panel destruido');
    this.socketService.disconnect();
  }
}
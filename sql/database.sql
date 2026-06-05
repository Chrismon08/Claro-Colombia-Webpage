-- ============================================================
--  CLARO COLOMBIA v2 — SQL Server completo
--  Incluye: tablas de datos de empleados, productos con
--  suspensión, ventas, inventario, sedes, etc.
-- ============================================================
USE master;
GO
IF DB_ID('claro_colombia') IS NOT NULL
BEGIN
    ALTER DATABASE claro_colombia SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE claro_colombia;
END
GO
CREATE DATABASE claro_colombia;
GO
USE claro_colombia;
GO

-- ══════════════ ROLES ══════════════
CREATE TABLE roles (
    id     TINYINT IDENTITY(1,1) PRIMARY KEY,
    nombre NVARCHAR(50) NOT NULL UNIQUE
);
GO
INSERT INTO roles (nombre) VALUES ('vendedor'),('administrador'),('cliente');
GO

-- ══════════════ SEDES ══════════════
CREATE TABLE sedes (
    id           INT IDENTITY(1,1) PRIMARY KEY,
    nombre       NVARCHAR(100) NOT NULL UNIQUE,
    ciudad       NVARCHAR(100) NOT NULL,
    departamento NVARCHAR(100) NOT NULL DEFAULT 'Antioquia',
    direccion    NVARCHAR(200),
    telefono     NVARCHAR(20),
    horario      NVARCHAR(50) DEFAULT '8:00 AM - 6:00 PM',
    estado       NVARCHAR(10) NOT NULL DEFAULT 'Activa' CHECK (estado IN ('Activa','Inactiva')),
    creado_en    DATETIME2 NOT NULL DEFAULT GETDATE()
);
GO
INSERT INTO sedes (nombre, ciudad, departamento, direccion, telefono, horario) VALUES
('Sede Centro',    'Medellín',  'Antioquia', 'Calle 50 #49-44, CC El Punto',     '6042311111', 'Lun-Sab 8am-8pm'),
('Sede Norte',     'Medellín',  'Antioquia', 'Cra 64 #98-30, CC Santafé',        '6042322222', 'Lun-Dom 9am-9pm'),
('Sede Sur',       'Envigado',  'Antioquia', 'Calle 38 Sur #43C-105, Mayorca',   '6042333333', 'Lun-Dom 9am-9pm'),
('Sede Occidente', 'Bello',     'Antioquia', 'Cra 51 #34-90, Centro',            '6042344444', 'Lun-Sab 8am-7pm'),
('Sede Oriente',   'Rionegro',  'Antioquia', 'Calle 51 #48-30, Llanogrande',     '6045511111', 'Lun-Sab 9am-6pm'),
('Sede Laureles',  'Medellín',  'Antioquia', 'Cra 76 #33-40, Laureles',          '6042366666', 'Lun-Sab 9am-7pm');
GO

-- ══════════════ USUARIOS ══════════════
CREATE TABLE usuarios (
    id             INT IDENTITY(1,1) PRIMARY KEY,
    nombre         NVARCHAR(150) NOT NULL,
    email          NVARCHAR(200) NOT NULL UNIQUE,
    password_hash  NVARCHAR(255) NOT NULL,
    id_rol         TINYINT NOT NULL,
    id_sede        INT NULL,
    documento      NVARCHAR(20),
    telefono       NVARCHAR(20),
    estado         NVARCHAR(15) NOT NULL DEFAULT 'Activo' CHECK (estado IN ('Activo','Suspendido','Inactivo')),
    creado_en      DATETIME2 NOT NULL DEFAULT GETDATE(),
    actualizado_en DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT fk_usuario_rol  FOREIGN KEY (id_rol) REFERENCES roles(id),
    CONSTRAINT fk_usuario_sede FOREIGN KEY (id_sede) REFERENCES sedes(id) ON DELETE SET NULL
);
GO

-- Hash bcrypt de 'password' → para usar '1234' ejecuta node generate-hash.js
INSERT INTO usuarios (nombre,email,password_hash,id_rol,id_sede,documento,telefono) VALUES
-- Admins
('Carlos Ramírez',  'admin@claro.com',    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',2,1,'1001234567','3001111111'),
('Laura Sánchez',   'admin2@claro.com',   '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',2,2,'1001234568','3001111112'),
-- Vendedores (algunos sin sede para probar asignación)
('Juan Pérez',      'vendedor@claro.com', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',1,1,'1017890001','3002220001'),
('Ana Gómez',       'vend2@claro.com',    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',1,1,'1017890002','3002220002'),
('Luis Rodríguez',  'vend3@claro.com',    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',1,2,'1017890003','3002220003'),
('María Martínez',  'vend4@claro.com',    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',1,2,'1017890004','3002220004'),
('Pedro García',    'vend5@claro.com',    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',1,3,'1017890005','3002220005'),
('Sofia Vargas',    'vend6@claro.com',    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',1,NULL,'1017890006','3002220006'),
('Jorge Castro',    'vend7@claro.com',    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',1,NULL,'1017890007','3002220007'),
('Valentina Ríos',  'vend8@claro.com',    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',1,4,'1017890008','3002220008'),
-- Clientes
('Mario López',     'cliente@claro.com',  '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',3,NULL,'2001234567','3003330001'),
('Camila Perez',    'cliente2@claro.com', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',3,NULL,'2001234568','3003330002'),
('David Torres',    'cliente3@claro.com', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',3,NULL,'2001234569','3003330003');
GO

-- ══════════════ DATOS EMPLEADOS — SUB-TABLAS ══════════════

-- Datos personales
CREATE TABLE datos_personales_emp (
    id           INT IDENTITY(1,1) PRIMARY KEY,
    id_usuario   INT NOT NULL,
    sexo         NVARCHAR(15),
    estado_civil NVARCHAR(20),
    f_nacimiento DATE,
    tipo_rh      NVARCHAR(5),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE
);
GO
INSERT INTO datos_personales_emp (id_usuario,sexo,estado_civil,f_nacimiento,tipo_rh) VALUES
(3,'Masculino','Soltero','1992-03-15','O+'),
(4,'Femenino','Soltera','1995-07-22','A+'),
(5,'Masculino','Casado','1988-11-10','B+'),
(6,'Femenino','Soltera','1993-04-05','O-'),
(7,'Masculino','Casado','1987-09-30','A-'),
(8,'Femenino','Soltera','1996-01-18','B+'),
(9,'Masculino','Soltero','1991-06-25','O+'),
(10,'Femenino','Soltera','1994-12-03','A+');
GO

-- Datos académicos
CREATE TABLE datos_academicos_emp (
    id           INT IDENTITY(1,1) PRIMARY KEY,
    id_usuario   INT NOT NULL,
    institucion  NVARCHAR(150) NOT NULL,
    nivel        NVARCHAR(50),
    f_inicio     DATE,
    f_fin        DATE,
    estado       NVARCHAR(20) DEFAULT 'Finalizado',
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE
);
GO
INSERT INTO datos_academicos_emp (id_usuario,institucion,nivel,f_inicio,f_fin,estado) VALUES
(3,'Universidad de Antioquia','Profesional','2010-01-15','2015-12-10','Finalizado'),
(3,'SENA','Técnico en ventas','2008-02-01','2009-11-30','Finalizado'),
(4,'SENA','Tecnólogo','2013-02-01','2015-11-30','Finalizado'),
(5,'Universidad Nacional','Profesional','2006-01-15','2011-12-15','Finalizado'),
(6,'Politécnico J. Isaza','Tecnólogo','2011-01-20','2014-11-20','Finalizado'),
(7,'SENA','Técnico','2005-02-10','2007-12-05','Finalizado'),
(8,'Universidad de Medellín','Profesional','2014-01-10','2019-12-10','Finalizado'),
(9,'CESDE','Técnico','2009-01-15','2011-11-20','Finalizado'),
(10,'Universidad EAFIT','Profesional','2012-02-10','2017-12-01','Finalizado');
GO

-- Datos laborales anteriores
CREATE TABLE datos_laborales_emp (
    id                INT IDENTITY(1,1) PRIMARY KEY,
    id_usuario        INT NOT NULL,
    empresa_anterior  NVARCHAR(100),
    cargo             NVARCHAR(50),
    funciones         NVARCHAR(300),
    f_inicio          DATE,
    f_fin             DATE,
    referencia        NVARCHAR(200),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE
);
GO
INSERT INTO datos_laborales_emp (id_usuario,empresa_anterior,cargo,funciones,f_inicio,f_fin,referencia) VALUES
(3,'Movistar','Vendedor','Venta de equipos celulares y planes','2016-01-10','2020-05-20','Jefe directo: Juan Lozano — 3109991111'),
(4,'Tigo','Asesora','Atención al cliente y ventas','2016-02-01','2021-06-30','Jefe: María Díaz — 3109992222'),
(5,'Claro Antiguo','Administrador','Gestión de punto de venta','2012-03-15','2019-08-20','Jefe: Carlos M. — 3109993333'),
(6,'Alkosto','Vendedora','Venta de tecnología','2015-01-10','2020-03-30','Jefe: Pedro J. — 3109994444'),
(7,'Éxito','Asesor','Atención y venta celulares','2010-05-01','2018-11-15','Jefe: Laura G. — 3109995555'),
(8,'Samsung Store','Vendedora','Venta directa Samsung','2019-02-01','2023-04-20','Jefe: Diego R. — 3109996666'),
(9,'Ktronix','Vendedor','Venta de celulares y accesorios','2012-03-10','2020-10-01','Jefe: Ana P. — 3109997777'),
(10,'Falabella','Asesora','Atención al cliente','2018-04-01','2023-09-15','Jefe: Luis C. — 3109998888');
GO

-- Datos de contacto
CREATE TABLE datos_contacto_emp (
    id          INT IDENTITY(1,1) PRIMARY KEY,
    id_usuario  INT NOT NULL,
    tel1        NVARCHAR(20),
    tel2        NVARCHAR(20),
    correo      NVARCHAR(100),
    direccion   NVARCHAR(200),
    ciudad      NVARCHAR(50),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE
);
GO
INSERT INTO datos_contacto_emp (id_usuario,tel1,tel2,correo,direccion,ciudad) VALUES
(3,'3002220001','6041110001','juan.perez@personal.com','Calle 45 #30-12, Barrio Colombia','Medellín'),
(4,'3002220002',NULL,'ana.gomez@personal.com','Cra 70 #48-22, Laureles','Medellín'),
(5,'3002220003','6041110003','luis.rodriguez@personal.com','Calle 10 #25-45, Centro','Medellín'),
(6,'3002220004',NULL,'maria.martinez@personal.com','Cra 43A #34-95, El Poblado','Medellín'),
(7,'3002220005','6041110005','pedro.garcia@personal.com','Calle 80 #65-20, Robledo','Medellín'),
(8,'3002220006',NULL,'sofia.vargas@personal.com','Cra 50 #10-30, Centro','Envigado'),
(9,'3002220007',NULL,'jorge.castro@personal.com','Calle 20 #45-10, Niquia','Bello'),
(10,'3002220008','6041110008','vale.rios@personal.com','Cra 76 #32B-50, Laureles','Medellín');
GO

-- Datos familiares
CREATE TABLE datos_familiares_emp (
    id         INT IDENTITY(1,1) PRIMARY KEY,
    id_usuario INT NOT NULL,
    nombre     NVARCHAR(100),
    parentesco NVARCHAR(30),
    telefono   NVARCHAR(20),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id) ON DELETE CASCADE
);
GO
INSERT INTO datos_familiares_emp (id_usuario,nombre,parentesco,telefono) VALUES
(3,'Marta López','Madre','3101110001'),
(3,'Carlos Pérez','Padre','3101110002'),
(4,'José Gómez','Padre','3101110003'),
(5,'Claudia Torres','Esposa','3101110004'),
(5,'Luis Jr. Rodríguez','Hijo','N/A'),
(6,'Luis Martínez','Padre','3101110005'),
(7,'Ana García','Esposa','3101110006'),
(8,'Pedro Sánchez','Padre','3101110007'),
(9,'Laura Castro','Madre','3101110008'),
(10,'Carlos Vargas','Padre','3101110009');
GO

-- ══════════════ PRODUCTOS ══════════════
CREATE TABLE productos (
    id               INT IDENTITY(1,1) PRIMARY KEY,
    nombre           NVARCHAR(200) NOT NULL,
    referencia       NVARCHAR(50) NOT NULL UNIQUE,
    marca            NVARCHAR(100),
    modelo           NVARCHAR(100),
    descripcion      NVARCHAR(MAX),
    almacenamiento   NVARCHAR(50),
    ram              NVARCHAR(30),
    pantalla         NVARCHAR(50),
    camara_principal NVARCHAR(80),
    bateria          NVARCHAR(30),
    procesador       NVARCHAR(100),
    sistema_op       NVARCHAR(50),
    color            NVARCHAR(50),
    garantia         NVARCHAR(30) DEFAULT '1 año',
    precio           DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (precio >= 0),
    imagen_url       NVARCHAR(500),
    estado           NVARCHAR(15) NOT NULL DEFAULT 'Activo'
                     CHECK (estado IN ('Activo','Suspendido','Inactivo')),
    creado_en        DATETIME2 NOT NULL DEFAULT GETDATE(),
    actualizado_en   DATETIME2 NOT NULL DEFAULT GETDATE()
);
GO

INSERT INTO productos (nombre,referencia,marca,modelo,descripcion,almacenamiento,ram,pantalla,camara_principal,bateria,procesador,sistema_op,color,garantia,precio) VALUES
('Samsung Galaxy S24 Ultra','SAM-S24U','Samsung','Galaxy S24 Ultra','Buque insignia con S Pen, zoom 10x y pantalla Dynamic AMOLED 6.8".','256GB','12GB','6.8" Dynamic AMOLED 2X 120Hz','200MP + 12MP + 50MP + 10MP','5000 mAh','Snapdragon 8 Gen 3','Android 14','Titanium Black','1 año',5200000),
('Samsung Galaxy A55 5G','SAM-A55','Samsung','Galaxy A55','Marco de metal, Super AMOLED 6.6" y cámara 50MP con OIS.','256GB','8GB','6.6" Super AMOLED 120Hz','50MP + 12MP + 5MP','5000 mAh','Exynos 1480','Android 14','Awesome Iceblue','1 año',1800000),
('Samsung Galaxy M35','SAM-M35','Samsung','Galaxy M35','Batería 6000mAh, pantalla FHD+ 6.7" y cámara 50MP.','128GB','6GB','6.7" Super AMOLED 120Hz','50MP + 8MP + 2MP','6000 mAh','Exynos 1380','Android 14','Thunder Grey','1 año',980000),
('iPhone 15 Pro Max','APL-15PM','Apple','iPhone 15 Pro Max','Chip A17 Pro, zoom óptico 5x y titanio. Super Retina XDR 6.7".','256GB','8GB','6.7" Super Retina XDR 120Hz','48MP + 12MP + 12MP','4422 mAh','Apple A17 Pro','iOS 17','Natural Titanium','1 año',6800000),
('iPhone 15','APL-15','Apple','iPhone 15','Dynamic Island, chip A16 Bionic, cámara 48MP. USB-C.','128GB','6GB','6.1" Super Retina XDR 60Hz','48MP + 12MP','3877 mAh','Apple A16 Bionic','iOS 17','Negro','1 año',4500000),
('iPhone 14','APL-14','Apple','iPhone 14','Chip A15 Bionic, modo acción para video.','128GB','6GB','6.1" Super Retina XDR 60Hz','12MP + 12MP','3279 mAh','Apple A15 Bionic','iOS 17','Medianoche','1 año',3200000),
('Xiaomi Redmi Note 13 Pro','XIA-N13P','Xiaomi','Redmi Note 13 Pro','Sensor 200MP con OIS. Carga turbo 67W.','256GB','8GB','6.67" AMOLED 120Hz','200MP + 8MP + 2MP','5000 mAh','Helio G99 Ultra','Android 13','Midnight Black','1 año',1350000),
('Xiaomi Redmi 13C','XIA-R13C','Xiaomi','Redmi 13C','Smartphone de entrada con gran batería y cámara 50MP.','128GB','4GB','6.74" IPS LCD 90Hz','50MP + 2MP','5000 mAh','MediaTek Helio G85','Android 13','Clover Green','1 año',580000),
('Motorola Edge 50 Pro','MOT-E50P','Motorola','Edge 50 Pro','pOLED 144Hz, cámara 50MP con IA. Carga 68W.','512GB','12GB','6.7" pOLED 144Hz','50MP + 13MP + 10MP','4500 mAh','Snapdragon 7s Gen 2','Android 14','Moonlight Pearl','1 año',2100000),
('Motorola Moto G84','MOT-G84','Motorola','Moto G84','pOLED 6.5", Dolby Atmos, cámara 50MP.','256GB','12GB','6.5" pOLED 120Hz','50MP + 8MP','5000 mAh','Snapdragon 695','Android 13','Viva Magenta','1 año',950000),
('OPPO Reno 11F','OPP-R11F','OPPO','Reno 11F','Ultra delgado, AMOLED 6.7", frontal 32MP, carga 67W.','256GB','8GB','6.7" AMOLED 120Hz','64MP + 8MP + 2MP','5000 mAh','MediaTek Helio G99','Android 14','Sunset Orange','1 año',1100000),
('Huawei Nova 12 SE','HUA-N12SE','Huawei','Nova 12 SE','Frontal 60MP, carga 100W, diseño 7.09mm, OLED 6.67".','256GB','8GB','6.67" OLED 90Hz','108MP + 8MP + 2MP','4500 mAh','Snapdragon 680','HarmonyOS 4','Oro','1 año',1200000);
GO

-- ══════════════ INVENTARIO ══════════════
CREATE TABLE inventario (
    id             INT IDENTITY(1,1) PRIMARY KEY,
    id_producto    INT NOT NULL,
    id_sede        INT NOT NULL,
    stock          INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
    stock_minimo   INT NOT NULL DEFAULT 3 CHECK (stock_minimo >= 0),
    actualizado_en DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT uq_inv UNIQUE (id_producto, id_sede),
    FOREIGN KEY (id_producto) REFERENCES productos(id) ON DELETE CASCADE,
    FOREIGN KEY (id_sede)     REFERENCES sedes(id)     ON DELETE CASCADE
);
GO
INSERT INTO inventario (id_producto,id_sede,stock,stock_minimo) VALUES
(1,1,8,3),(1,2,5,3),(1,3,3,2),(1,4,4,2),
(2,1,15,5),(2,2,12,5),(2,3,10,4),(2,4,8,4),(2,5,6,3),(2,6,9,4),
(3,1,20,5),(3,2,18,5),(3,3,15,5),(3,5,10,4),
(4,1,6,2),(4,2,4,2),(4,3,5,2),
(5,1,10,4),(5,2,8,4),(5,3,7,3),(5,4,6,3),(5,6,5,3),
(6,1,12,5),(6,2,10,4),(6,4,8,4),(6,5,7,4),
(7,1,18,5),(7,2,15,5),(7,3,12,4),(7,4,10,4),(7,5,8,4),(7,6,11,4),
(8,1,25,8),(8,2,22,8),(8,3,20,7),(8,4,18,7),(8,5,15,6),(8,6,20,7),
(9,1,10,3),(9,2,8,3),(9,3,6,3),(9,6,5,3),
(10,1,15,5),(10,2,12,5),(10,3,10,4),(10,4,9,4),(10,5,8,4),
(11,1,12,4),(11,2,10,4),(11,3,8,3),(11,5,7,3),
(12,1,8,3),(12,2,6,3),(12,4,5,2),(12,6,4,2);
GO

-- ══════════════ VENTAS ══════════════
CREATE TABLE ventas (
    id               INT IDENTITY(1,1) PRIMARY KEY,
    id_producto      INT NOT NULL,
    id_vendedor      INT NOT NULL,
    id_sede          INT NOT NULL,
    id_cliente       INT NULL,
    cantidad         INT NOT NULL DEFAULT 1 CHECK (cantidad > 0 AND cantidad <= 1000),
    precio_unitario  DECIMAL(12,2) NOT NULL CHECK (precio_unitario >= 0),
    total            AS (cantidad * precio_unitario) PERSISTED,
    estado           NVARCHAR(15) NOT NULL DEFAULT 'Completada'
                     CHECK (estado IN ('Completada','Pendiente','Cancelada')),
    fecha            DATETIME2 NOT NULL DEFAULT GETDATE(),
    notas            NVARCHAR(MAX),
    FOREIGN KEY (id_producto) REFERENCES productos(id),
    FOREIGN KEY (id_vendedor) REFERENCES usuarios(id),
    FOREIGN KEY (id_sede)     REFERENCES sedes(id),
    FOREIGN KEY (id_cliente)  REFERENCES usuarios(id)
);
GO
INSERT INTO ventas (id_producto,id_vendedor,id_sede,id_cliente,cantidad,precio_unitario,estado,fecha) VALUES
(1,3,1,11,1,5200000,'Completada',DATEADD(day,-1,GETDATE())),
(2,3,1,12,2,1800000,'Completada',DATEADD(day,-1,GETDATE())),
(4,4,1,11,1,6800000,'Completada',DATEADD(day,-2,GETDATE())),
(5,5,2,12,1,4500000,'Completada',DATEADD(day,-2,GETDATE())),
(7,6,2,13,1,1350000,'Completada',DATEADD(day,-3,GETDATE())),
(8,7,3,11,3,580000, 'Completada',DATEADD(day,-3,GETDATE())),
(2,4,1,12,1,1800000,'Completada',DATEADD(day,-4,GETDATE())),
(6,10,4,13,1,3200000,'Completada',DATEADD(day,-4,GETDATE())),
(10,3,1,11,1,950000, 'Completada',DATEADD(day,-5,GETDATE())),
(3,4,1,12,2,980000,  'Completada',DATEADD(day,-5,GETDATE())),
(9,5,2,13,1,2100000,'Completada',DATEADD(day,-6,GETDATE())),
(11,6,2,11,1,1100000,'Completada',DATEADD(day,-7,GETDATE())),
(1,3,1,12,1,5200000,'Completada',DATEADD(day,-8,GETDATE())),
(5,7,3,13,2,4500000,'Completada',DATEADD(day,-9,GETDATE())),
(12,7,3,11,1,1200000,'Completada',DATEADD(day,-10,GETDATE())),
(2,3,1,12,1,1800000,'Completada',DATEADD(day,-11,GETDATE())),
(4,4,1,13,1,6800000,'Pendiente', DATEADD(day,-1,GETDATE())),
(7,5,2,11,2,1350000,'Completada',DATEADD(day,-12,GETDATE())),
(8,6,2,12,4,580000, 'Completada',DATEADD(day,-13,GETDATE())),
(6,10,4,13,1,3200000,'Completada',DATEADD(day,-14,GETDATE()));
GO

-- ══════════════ VISTAS ══════════════
CREATE VIEW v_inventario AS
SELECT i.id,p.nombre AS producto,p.referencia AS ref,p.marca,p.modelo,
       p.almacenamiento,p.ram,p.pantalla,p.bateria,p.procesador,p.sistema_op,
       p.color,p.precio,i.stock,i.stock_minimo,
       CASE WHEN i.stock=0 THEN 'Agotado' WHEN i.stock<i.stock_minimo THEN 'Bajo' ELSE 'OK' END AS estado_stock,
       s.nombre AS sede,s.ciudad,i.id_sede,p.id AS id_producto
FROM inventario i
JOIN productos p ON p.id=i.id_producto
JOIN sedes s ON s.id=i.id_sede
WHERE p.estado='Activo';
GO

CREATE VIEW v_ventas AS
SELECT v.id,p.nombre AS producto,p.marca,p.referencia AS ref,
       v.cantidad,v.precio_unitario,v.total,v.estado,
       CONVERT(NVARCHAR(19),v.fecha,120) AS fecha,
       uv.nombre AS vendedor,s.nombre AS sede,s.id AS id_sede_val,
       uc.nombre AS cliente,v.id_vendedor,v.notas
FROM ventas v
JOIN productos p ON p.id=v.id_producto
JOIN usuarios uv ON uv.id=v.id_vendedor
JOIN sedes s ON s.id=v.id_sede
LEFT JOIN usuarios uc ON uc.id=v.id_cliente;
GO

CREATE VIEW v_empleados AS
SELECT u.id,u.nombre,u.email,u.documento,u.telefono,
       r.nombre AS rol,s.nombre AS sede,s.id AS id_sede,
       u.estado,CONVERT(NVARCHAR(10),u.creado_en,120) AS creado_en
FROM usuarios u
JOIN roles r ON r.id=u.id_rol
LEFT JOIN sedes s ON s.id=u.id_sede
WHERE r.nombre IN ('vendedor','administrador');
GO

CREATE VIEW v_catalogo AS
SELECT p.id,p.nombre,p.referencia,p.marca,p.modelo,p.descripcion,
       p.almacenamiento,p.ram,p.pantalla,p.camara_principal,p.bateria,
       p.procesador,p.sistema_op,p.color,p.garantia,p.precio,p.imagen_url,
       COALESCE(SUM(i.stock),0) AS stock_total
FROM productos p
LEFT JOIN inventario i ON i.id_producto=p.id
WHERE p.estado='Activo'
GROUP BY p.id,p.nombre,p.referencia,p.marca,p.modelo,p.descripcion,
         p.almacenamiento,p.ram,p.pantalla,p.camara_principal,p.bateria,
         p.procesador,p.sistema_op,p.color,p.garantia,p.precio,p.imagen_url;
GO

-- ══════════════ STORED PROCEDURE ══════════════
CREATE PROCEDURE sp_registrar_venta
    @p_id_producto INT, @p_id_vendedor INT, @p_id_sede INT,
    @p_id_cliente INT, @p_cantidad INT,
    @p_resultado NVARCHAR(200) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @v_stock INT=0, @v_precio DECIMAL(12,2)=0;
    SELECT @v_stock=i.stock, @v_precio=p.precio
    FROM inventario i JOIN productos p ON p.id=i.id_producto
    WHERE i.id_producto=@p_id_producto AND i.id_sede=@p_id_sede;

    IF @v_stock IS NULL OR @v_stock=0
        SET @p_resultado='ERROR: Producto no disponible en esa sede';
    ELSE IF @v_stock<@p_cantidad
        SET @p_resultado='ERROR: Stock insuficiente. Disponible: '+CAST(@v_stock AS NVARCHAR);
    ELSE BEGIN
        BEGIN TRANSACTION;
        INSERT INTO ventas (id_producto,id_vendedor,id_sede,id_cliente,cantidad,precio_unitario,estado)
        VALUES (@p_id_producto,@p_id_vendedor,@p_id_sede,@p_id_cliente,@p_cantidad,@v_precio,'Completada');
        UPDATE inventario SET stock=stock-@p_cantidad,actualizado_en=GETDATE()
        WHERE id_producto=@p_id_producto AND id_sede=@p_id_sede;
        COMMIT;
        SET @p_resultado='OK: Venta registrada correctamente';
    END
END;
GO

-- ══════════════ ÍNDICES PARA INFORMES ══════════════
CREATE NONCLUSTERED INDEX ix_ventas_fecha ON ventas (fecha) INCLUDE (id_vendedor, cantidad, precio_unitario, estado);
GO
CREATE NONCLUSTERED INDEX ix_ventas_vendedor ON ventas (id_vendedor) INCLUDE (fecha, id_sede);
GO

-- ══════════════════════════════════════════════════════
--  TRIGGERS (5) + TABLAS DE SOPORTE
-- ══════════════════════════════════════════════════════

-- ┌──────────────────────────────────────────────┐
-- │ TABLA: auditoria_ventas                       │
-- │ Registra cada venta realizada para trazabilidad│
-- └──────────────────────────────────────────────┘
CREATE TABLE auditoria_ventas (
    id            INT IDENTITY(1,1) PRIMARY KEY,
    id_venta      INT NOT NULL,
    id_producto   INT NOT NULL,
    id_vendedor   INT NOT NULL,
    id_sede       INT NOT NULL,
    id_cliente    INT NULL,
    cantidad      INT NOT NULL,
    total         DECIMAL(14,2) NOT NULL,
    registrado_en DATETIME2 NOT NULL DEFAULT GETDATE(),
    accion        NVARCHAR(20) NOT NULL DEFAULT 'INSERT'
);
GO

-- TRIGGER 1: Auditoría automática de ventas
-- Cada vez que se inserta una venta, se registra en auditoria_ventas
CREATE TRIGGER trg_auditoria_ventas
ON ventas AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO auditoria_ventas (id_venta, id_producto, id_vendedor, id_sede, id_cliente, cantidad, total, accion)
    SELECT i.id, i.id_producto, i.id_vendedor, i.id_sede, i.id_cliente,
           i.cantidad, i.cantidad * i.precio_unitario, 'INSERT'
    FROM inserted i;
END;
GO

-- ┌──────────────────────────────────────────────┐
-- │ TABLA: alertas_stock                          │
-- │ Se genera cuando el stock cae por debajo del  │
-- │ mínimo configurado                            │
-- └──────────────────────────────────────────────┘
CREATE TABLE alertas_stock (
    id           INT IDENTITY(1,1) PRIMARY KEY,
    id_producto  INT NOT NULL,
    id_sede      INT NOT NULL,
    stock_actual INT NOT NULL,
    stock_minimo INT NOT NULL,
    generada_en  DATETIME2 NOT NULL DEFAULT GETDATE(),
    leida        BIT NOT NULL DEFAULT 0
);
GO

-- TRIGGER 2: Alerta automática de stock bajo
-- Cuando el inventario se actualiza y el stock queda por debajo del mínimo
CREATE TRIGGER trg_alerta_stock_bajo
ON inventario AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO alertas_stock (id_producto, id_sede, stock_actual, stock_minimo)
    SELECT i.id_producto, i.id_sede, i.stock, i.stock_minimo
    FROM inserted i
    WHERE i.stock < i.stock_minimo AND i.stock >= 0;
END;
GO

-- ┌──────────────────────────────────────────────┐
-- │ TABLA: historial_precios                      │
-- │ Registra cambios de precio en productos       │
-- └──────────────────────────────────────────────┘
CREATE TABLE historial_precios (
    id            INT IDENTITY(1,1) PRIMARY KEY,
    id_producto   INT NOT NULL,
    precio_anterior DECIMAL(12,2) NOT NULL,
    precio_nuevo    DECIMAL(12,2) NOT NULL,
    cambiado_en   DATETIME2 NOT NULL DEFAULT GETDATE(),
    FOREIGN KEY (id_producto) REFERENCES productos(id)
);
GO

-- TRIGGER 3: Historial de cambios de precio
-- Cuando se actualiza el precio de un producto, se guarda el anterior y el nuevo
CREATE TRIGGER trg_historial_precios
ON productos AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO historial_precios (id_producto, precio_anterior, precio_nuevo)
    SELECT i.id, d.precio, i.precio
    FROM inserted i
    JOIN deleted d ON d.id = i.id
    WHERE i.precio != d.precio;
END;
GO

-- ┌──────────────────────────────────────────────┐
-- │ TABLA: log_cambios_estado                     │
-- │ Registra cambios de estado de usuarios        │
-- │ (Activo→Suspendido, etc.)                     │
-- └──────────────────────────────────────────────┘
CREATE TABLE log_cambios_estado (
    id              INT IDENTITY(1,1) PRIMARY KEY,
    id_usuario      INT NOT NULL,
    estado_anterior NVARCHAR(15) NOT NULL,
    estado_nuevo    NVARCHAR(15) NOT NULL,
    cambiado_en     DATETIME2 NOT NULL DEFAULT GETDATE()
);
GO

-- TRIGGER 4: Log de cambios de estado de usuarios
-- Registra cuando un empleado es suspendido, reactivado, etc.
CREATE TRIGGER trg_log_estado_usuario
ON usuarios AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO log_cambios_estado (id_usuario, estado_anterior, estado_nuevo)
    SELECT i.id, d.estado, i.estado
    FROM inserted i
    JOIN deleted d ON d.id = i.id
    WHERE i.estado != d.estado;
END;
GO

-- TRIGGER 5: Restaurar stock al cancelar venta
-- Si una venta cambia a estado 'Cancelada', se devuelve la cantidad al inventario
CREATE TRIGGER trg_restaurar_stock_cancelacion
ON ventas AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    -- Solo actuar si el estado cambió a 'Cancelada' desde otro estado
    UPDATE inv
    SET inv.stock = inv.stock + i.cantidad,
        inv.actualizado_en = GETDATE()
    FROM inventario inv
    JOIN inserted i ON inv.id_producto = i.id_producto AND inv.id_sede = i.id_sede
    JOIN deleted  d ON d.id = i.id
    WHERE i.estado = 'Cancelada' AND d.estado != 'Cancelada';
END;
GO


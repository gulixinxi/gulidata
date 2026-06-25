
INSERT INTO clients (id, name, description, created_at, updated_at)
VALUES ('c1', '谷粒科技', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
       ('c2', '客户A', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO files (id, name, path, size, file_type, status, hash, created_at, updated_at)
VALUES ('f1', '项目方案.docx', 'uploads/demo/项目方案.docx', 2048576, 'document', 'PENDING', 'hash-f1', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
       ('f2', '数据报表.xlsx', 'uploads/demo/数据报表.xlsx', 1048576, 'spreadsheet', 'PENDING', 'hash-f2', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
       ('f3', '会议纪要.pdf', 'uploads/demo/会议纪要.pdf', 512000, 'pdf', 'ORGANIZED', 'hash-f3', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
       ('f4', '产品图片.jpg', 'uploads/demo/产品图片.jpg', 3145728, 'image', 'PENDING', 'hash-f4', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
       ('f5', '合同模板.docx', 'uploads/demo/合同模板.docx', 256000, 'document', 'ARCHIVED', 'hash-f5', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
       ('f6', '财务数据.xlsx', 'uploads/demo/财务数据.xlsx', 5242880, 'spreadsheet', 'PENDING', 'hash-f6', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
       ('f7', '培训视频.mp4', 'uploads/demo/培训视频.mp4', 104857600, 'video', 'PENDING', 'hash-f7', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
       ('f8', '备份文件.zip', 'uploads/demo/备份文件.zip', 15728640, 'archive', 'PENDING', 'dup-archive', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

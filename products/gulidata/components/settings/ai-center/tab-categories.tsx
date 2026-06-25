"use client";

import { useState } from "react";
import { Folder, Plus, Edit2, Trash2, Eye, Check, Building2, Briefcase, Video, Palette, GraduationCap, Headphones } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionCard } from "@/components/system/section-card";
import { useCustomCategories, useUpdateCustomCategory, useDeleteCustomCategory } from "@/lib/api/settings";

const INDUSTRY_TEMPLATES = [
  {
    id: "finance",
    name: "财务/会计",
    icon: "Building2",
    description: "适合会计师事务所、财务团队",
    categories: ["发票凭证", "财务报表", "税务资料", "合同协议", "银行对账", "预算案", "审计报告", "发票管理", "报销单据", "财务分析"]
  },
  {
    id: "legal",
    name: "律师/法务",
    icon: "Briefcase",
    description: "适合律师事务所、企业法务",
    categories: ["合同模板", "诉讼材料", "法律法规", "案例分析", "客户资料", "函件往来", "知识产权", "合规文档", "仲裁材料", "尽职调查"]
  },
  {
    id: "content",
    name: "自媒体/短视频",
    icon: "Video",
    description: "适合内容创作者、MCN机构",
    categories: ["脚本文案", "拍摄素材", "背景音乐", "字幕文件", "平台数据", "合作方案", "创意灵感", "热点追踪", "粉丝运营", "商业合作"]
  },
  {
    id: "design",
    name: "设计师",
    icon: "Palette",
    description: "适合平面设计、UI/UX设计师",
    categories: ["设计源文件", "字体素材", "图标库", "设计灵感", "客户反馈", "品牌规范", "提案文档", "竞品分析", "印刷文件", "项目总结"]
  },
  {
    id: "student",
    name: "学生/研究生",
    icon: "GraduationCap",
    description: "适合学生、科研人员",
    categories: ["课件笔记", "参考文献", "论文草稿", "实验数据", "开题报告", "答辩材料", "导师沟通", "学术会议", "奖学金材料", "毕业设计"]
  },
  {
    id: "sales",
    name: "销售/客服",
    icon: "Headphones",
    description: "适合销售团队、客服部门",
    categories: ["客户资料", "销售话术", "产品手册", "订单合同", "售后记录", "市场分析", "拜访记录", "竞品对比", "培训资料", "KPI报表"]
  },
];

type TabType = "templates" | "custom" | "preview";

function getIndustryIcon(iconName: string) {
  switch (iconName) {
    case "Building2": return Building2;
    case "Briefcase": return Briefcase;
    case "Video": return Video;
    case "Palette": return Palette;
    case "GraduationCap": return GraduationCap;
    case "Headphones": return Headphones;
    default: return Folder;
  }
}

export function TabCategories() {
  const [activeTab, setActiveTab] = useState<TabType>("templates");
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDesc, setNewCategoryDesc] = useState("");
  const { data: customCategories, isLoading } = useCustomCategories();
  const updateCategory = useUpdateCustomCategory();
  const deleteCategory = useDeleteCustomCategory();

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplate(selectedTemplate === templateId ? null : templateId);
  };

  const handleStartEdit = (category: { id: string; name: string; description?: string }) => {
    setEditingId(category.id);
    setEditName(category.name);
    setEditDescription(category.description || "");
  };

  const handleSaveEdit = async () => {
    if (!editingId || !editName.trim()) return;
    await updateCategory.mutateAsync({
      id: editingId,
      name: editName.trim(),
      description: editDescription.trim() || undefined,
    });
    setEditingId(null);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditName("");
    setEditDescription("");
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    setNewCategoryName("");
    setNewCategoryDesc("");
    setShowAddForm(false);
  };

  const handleDeleteCategory = async (id: string) => {
    if (confirm("确定要删除这个分类吗？")) {
      await deleteCategory.mutateAsync(id);
    }
  };

  const selectedTemplateData = INDUSTRY_TEMPLATES.find(t => t.id === selectedTemplate);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <Button
          onClick={() => setActiveTab("templates")}
          variant={activeTab === "templates" ? "default" : "ghost"}
          size="sm"
          className={activeTab === "templates" ? "bg-blue-600 hover:bg-blue-700" : ""}
        >
          行业模板
        </Button>
        <Button
          onClick={() => setActiveTab("custom")}
          variant={activeTab === "custom" ? "default" : "ghost"}
          size="sm"
          className={activeTab === "custom" ? "bg-blue-600 hover:bg-blue-700" : ""}
        >
          自定义分类
        </Button>
        <Button
          onClick={() => setActiveTab("preview")}
          variant={activeTab === "preview" ? "default" : "ghost"}
          size="sm"
          className={activeTab === "preview" ? "bg-blue-600 hover:bg-blue-700" : ""}
        >
          分类预览
        </Button>
      </div>

      {activeTab === "templates" && (
        <SectionCard
          title="行业分类模板"
          description="选择适合您行业的分类方案，每个模板包含10个分类文件夹"
        >
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {INDUSTRY_TEMPLATES.map((template) => {
              const Icon = getIndustryIcon(template.icon);
              const isSelected = selectedTemplate === template.id;
              return (
                <button
                  key={template.id}
                  onClick={() => handleSelectTemplate(template.id)}
                  className={" rounded-xl border-2 p-4 text-left transition-all " + (isSelected ? "border-blue-500 bg-blue-50" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50")}
                >
                  <div className="flex items-start gap-3">
                    <div className={"rounded-xl p-2 " + (isSelected ? "bg-blue-100" : "bg-slate-100")}>
                      <Icon className={"h-5 w-5 " + (isSelected ? "text-blue-600" : "text-slate-600")} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{template.name}</span>
                        {isSelected && <Check className="h-4 w-4 text-blue-600" />}
                      </div>
                      <p className="mt-1 text-xs text-slate-500 line-clamp-2">{template.description}</p>
                      <p className="mt-2 text-xs text-slate-400">{template.categories.length} 个分类</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedTemplateData && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h4 className="text-sm font-medium text-slate-900 mb-3">{selectedTemplateData.name} - 分类文件夹</h4>
              <div className="flex flex-wrap gap-2">
                {selectedTemplateData.categories.map((cat) => (
                  <span
                    key={cat}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm text-slate-700 border border-slate-200"
                  >
                    <Folder className="h-3.5 w-3.5 text-slate-400" />
                    {cat}
                  </span>
                ))}
              </div>
              <Button
                size="sm"
                className="mt-4 bg-blue-600 hover:bg-blue-700 rounded-xl"
                onClick={() => alert("应用模板功能需要后端支持")}
              >
                应用此模板
              </Button>
            </div>
          )}
        </SectionCard>
      )}

      {activeTab === "custom" && (
        <SectionCard
          title="自定义分类"
          description="创建和管理您自己的分类方案"
          action={
            <Button
              size="sm"
              className="bg-blue-600 hover:bg-blue-700 rounded-xl"
              onClick={() => setShowAddForm(true)}
            >
              <Plus className="mr-1 h-4 w-4" />
              新增分类
            </Button>
          }
        >
          {showAddForm && (
            <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-4">
              <h4 className="text-sm font-medium text-slate-900 mb-3">新增分类</h4>
              <div className="space-y-3">
                <Input
                  placeholder="分类名称"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="rounded-xl"
                />
                <Input
                  placeholder="分类描述（可选）"
                  value={newCategoryDesc}
                  onChange={(e) => setNewCategoryDesc(e.target.value)}
                  className="rounded-xl"
                />
                <div className="flex gap-2">
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700 rounded-xl" onClick={handleAddCategory}>
                    保存
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    rounded-xl
                    onClick={() => {
                      setShowAddForm(false);
                      setNewCategoryName("");
                      setNewCategoryDesc("");
                    }}
                  >
                    取消
                  </Button>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {isLoading ? (
              <div className="text-center py-8 text-slate-500">加载中...</div>
            ) : customCategories && customCategories.length > 0 ? (
              customCategories.map((category) => (
                <div key={category.id} className="rounded-xl border border-slate-200 bg-white p-4">
                  {editingId === category.id ? (
                    <div className="space-y-3">
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="rounded-xl"
                        placeholder="分类名称"
                      />
                      <Input
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="rounded-xl"
                        placeholder="分类描述"
                      />
                      <div className="flex gap-2">
                        <Button size="sm" className="bg-blue-600 hover:bg-blue-700 rounded-xl" onClick={handleSaveEdit}>
                          保存
                        </Button>
                        <Button size="sm" variant="outline" rounded-xl onClick={handleCancelEdit}>
                          取消
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <Folder className="h-4 w-4 text-slate-400" />
                          <span className="text-sm font-medium text-slate-900">{category.name}</span>
                        </div>
                        {category.description && (
                          <p className="mt-1 text-xs text-slate-500 ml-6">{category.description}</p>
                        )}
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleStartEdit(category)}
                          className="rounded-xl"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteCategory(category.id)}
                          className="rounded-xl text-red-500 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-slate-500">
                <Folder className="h-12 w-12 mx-auto mb-3 text-slate-300" />
                <p>暂无自定义分类</p>
                <p className="text-xs mt-1">点击上方按钮新增分类</p>
              </div>
            )}
          </div>
        </SectionCard>
      )}

      {activeTab === "preview" && (
        <SectionCard title="分类预览" description="预览文件将如何被分类">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 mb-4">
            <div className="flex items-center gap-2 text-amber-800">
              <Eye className="h-4 w-4" />
              <span className="text-sm font-medium">预览模式</span>
            </div>
            <p className="mt-1 text-xs text-amber-700">以下是如何对示例文件进行分类的预览</p>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h4 className="text-sm font-medium text-slate-900 mb-3">将归类到: 发票凭证</h4>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Folder className="h-3.5 w-3.5" />
                  <span>invoice_2024_001.pdf</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Folder className="h-3.5 w-3.5" />
                  <span>报销单_张三_20240115.pdf</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Folder className="h-3.5 w-3.5" />
                  <span>增值税发票_甲公司.pdf</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h4 className="text-sm font-medium text-slate-900 mb-3">将归类到: 合同协议</h4>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Folder className="h-3.5 w-3.5" />
                  <span>劳动合同_2024.pdf</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Folder className="h-3.5 w-3.5" />
                  <span>采购合同_乙公司.docx</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h4 className="text-sm font-medium text-slate-900 mb-3">将归类到: 财务报表</h4>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Folder className="h-3.5 w-3.5" />
                  <span>Q4_2024_财务报告.xlsx</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Folder className="h-3.5 w-3.5" />
                  <span>资产负债表_2024年.pdf</span>
                </div>
              </div>
            </div>
          </div>
        </SectionCard>
      )}
    </div>
  );
}

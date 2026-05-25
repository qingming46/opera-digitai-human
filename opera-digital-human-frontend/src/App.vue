<script setup>
 import { ref } from 'vue'
 import { generateImageFromText, submit3DJob, query3DJob } from './services/api.js'
 import ThreeModelViewer from './components/ThreeModelViewer.vue'

 const prompt = ref('')
 const volcengineModelId = ref('251015')
 const generatedImageUrl = ref('')
 const generatedModelUrl = ref('')
 const originalModelUrl = ref('') // Store the raw Tencent URL for downloading
 const isGenerating = ref(false)

 const downloadModel = () => {
   if (!originalModelUrl.value) return
  
   // Use the proxy to download the file directly
   const proxyUrl = `/api/proxy-file?url=${encodeURIComponent(originalModelUrl.value)}`
   const link = document.createElement('a')
   link.href = proxyUrl
   link.download = 'model.glb'
   document.body.appendChild(link)
   link.click()
   document.body.removeChild(link)
 }

const openMixamo = () => {
  window.open('https://www.mixamo.com/', '_blank')
}

const handleLocalFileLoad = (event) => {
  const file = event.target.files[0]
  if (file) {
    const url = URL.createObjectURL(file)
    generatedModelUrl.value = url
  }
}

const generateAll = async () => {
  if (!prompt.value) return
  
  // 重置结果
  generatedImageUrl.value = ''
  generatedModelUrl.value = ''
  originalModelUrl.value = ''
  isGenerating.value = true
  
  try {
    // 第一步：生成图片
    console.log('正在生成图片...')
    const imageUrl = await generateImageFromText(prompt.value, volcengineModelId.value)
    generatedImageUrl.value = imageUrl
    console.log('图片生成成功:', imageUrl)
    
    // 第二步：基于生成的图片生成3D模型
    console.log('正在生成3D模型...')
    const { JobId } = await submit3DJob(imageUrl)
    
    // 轮询检查任务状态
    const poll = async () => {
      const result = await query3DJob(JobId)
      console.log('当前任务状态:', result.Status, result);

      if (result.Status === 'DONE') {
         return result;
      }
      if (result.Status === 'FAIL') {
         throw new Error(`3D generation failed: ${result.ErrorMessage || 'Unknown error'}`);
      }
      // 等待5秒后再次查询
      await new Promise(resolve => setTimeout(resolve, 5000))
      return poll()
    }
    
    const finalData = await poll()
    
    // Extract model URL from ResultFile3Ds
    let modelUrl = '';
    if (finalData.ResultFile3Ds && finalData.ResultFile3Ds.length > 0) {
        const glbFile = finalData.ResultFile3Ds.find(f => f.Type === 'GLB');
        modelUrl = glbFile ? glbFile.Url : finalData.ResultFile3Ds[0].Url;
    }

    if (modelUrl) {
        originalModelUrl.value = modelUrl;
        // Use local proxy to avoid CORS issues with Tencent COS
        generatedModelUrl.value = `/api/proxy-file?url=${encodeURIComponent(modelUrl)}`;
        console.log('3D模型生成成功:', modelUrl);
    } else {
        throw new Error('Task DONE but no model URL found');
    }
    
  } catch (error) {
     alert('生成失败，请检查控制台了解详情。')
     console.error('生成错误:', error)
   } finally {
     isGenerating.value = false
   }
 }
import ModelBoard from './components/ModelBoard.vue'
</script>

<template>
  <ModelBoard/>
  <div class="container" style="display: none;">
    <h1>Opera Digital Human Generator</h1>
    
    <div class="input-section">
      <div class="input-group">
        <input 
          v-model="volcengineModelId" 
          placeholder="Volcengine Model ID (Endpoint ID)"
          class="model-id-input"
        />
        <textarea 
          v-model="prompt" 
          placeholder="请输入您的要求（如：请给我生成一个旦角的Q版形象）..."
          rows="4"
        ></textarea>
        <button @click="generateAll" :disabled="isGenerating || !prompt" class="main-btn">
          {{ isGenerating ? '生成中...' : '一键生成' }}
        </button>
      </div>
    </div>

    <div class="results-section" v-if="generatedImageUrl || generatedModelUrl">
      <h2>生成结果</h2>
      <div class="results-grid">
        <!-- 图片结果 -->
        <div class="result-card" v-if="generatedImageUrl">
          <h3>生成的图片</h3>
          <div class="result-area">
            <img :src="generatedImageUrl" alt="Generated Image" />
          </div>
        </div>

        <!-- 3D模型结果 -->
        <div class="result-card" v-if="generatedModelUrl">
          <h3>生成的3D模型</h3>
          <div class="result-area">
            <ThreeModelViewer 
              :modelUrl="generatedModelUrl"
            />
          </div>
          
          <!-- 骨骼绑定工具栏 -->
          <div class="rigging-toolbar">
            <h4>骨骼绑定 (Rigging)</h4>
            <div class="rigging-steps">
              <div class="step">
                <span class="step-num">1</span>
                <button @click="downloadModel" class="secondary-btn">下载模型 (GLB)</button>
              </div>
              <div class="step">
                <span class="step-num">2</span>
                <button @click="openMixamo" class="secondary-btn">前往 Mixamo 绑定</button>
              </div>
              <div class="step">
                <span class="step-num">3</span>
                <label class="upload-btn">
                  上传绑定后的模型
                  <input type="file" accept=".glb,.gltf" @change="handleLocalFileLoad" hidden />
                </label>
              </div>
            </div>
            <p class="hint">提示：Mixamo 暂无 API，请手动上传下载的模型进行绑定，完成后在此上传预览动画。</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  color: #333;
}

h1 {
  text-align: center;
  margin-bottom: 2rem;
  color: #2c3e50;
  font-weight: 300;
  letter-spacing: 1px;
}

.input-section {
  background: white;
  padding: 2rem;
  border-radius: 12px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.08);
  margin-bottom: 2rem;
}

.input-group {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.model-id-input {
  padding: 0.8rem;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 0.9rem;
  background: #fdfdfd;
}

textarea {
  padding: 1rem;
  border: 1px solid #ddd;
  border-radius: 8px;
  resize: vertical;
  font-size: 1rem;
  min-height: 100px;
  background: #fdfdfd;
}

.main-btn {
  padding: 1rem;
  background-color: #3498db;
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-size: 1.1rem;
  font-weight: 500;
  transition: all 0.3s;
}

.main-btn:hover:not(:disabled) {
  background-color: #2980b9;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(52, 152, 219, 0.3);
}

.main-btn:disabled {
  background-color: #bdc3c7;
  cursor: not-allowed;
}

.secondary-btn, .upload-btn {
  padding: 0.6rem 1rem;
  background-color: #ecf0f1;
  color: #2c3e50;
  border: 1px solid #dcdde1;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: all 0.2s;
  display: inline-block;
  text-align: center;
}

.secondary-btn:hover, .upload-btn:hover {
  background-color: #dcdde1;
  border-color: #bdc3c7;
}

.upload-btn {
  background-color: #2ecc71;
  color: white;
  border: none;
}

.upload-btn:hover {
  background-color: #27ae60;
}

.result-area {
  margin-top: 1rem;
  border: 1px solid #eee;
  border-radius: 8px;
  overflow: hidden;
  background: #fafafa;
  min-height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.results-section {
  margin-top: 3rem;
}

.results-section h2 {
  text-align: center;
  margin-bottom: 2rem;
  color: #2c3e50;
}

.results-grid {
  display: grid;
  grid-template-columns: 1fr 1.2fr;
  gap: 2.5rem;
}

@media (max-width: 992px) {
  .results-grid {
    grid-template-columns: 1fr;
  }
}

.result-card {
  background: white;
  padding: 2rem;
  border-radius: 12px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.05);
  display: flex;
  flex-direction: column;
}

.result-card h3 {
  margin-top: 0;
  margin-bottom: 1.5rem;
  color: #34495e;
  text-align: center;
  font-weight: 500;
}

.rigging-toolbar {
  margin-top: 2rem;
  padding-top: 1.5rem;
  border-top: 1px solid #eee;
}

.rigging-toolbar h4 {
  margin: 0 0 1rem 0;
  color: #2c3e50;
  font-size: 1rem;
}

.rigging-steps {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1rem;
}

.step {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.step-num {
  background: #3498db;
  color: white;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.8rem;
  font-weight: bold;
}

.hint {
  font-size: 0.85rem;
  color: #7f8c8d;
  margin: 0;
  line-height: 1.4;
}

img {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
}
</style>

# ==================== 通用配置 ====================
# 输出文件保存路径
OUTPUT_IMAGE_PATH = "output/opera_character.png"  # 文生图输出路径
OUTPUT_PROCESSED_IMAGE_PATH = "output/opera_character_processed.png"  # 预处理后图片路径
OUTPUT_3D_MODEL_PATH = "output/opera_character_3d.obj"  # 3D模型输出路径

# ==================== 文生图配置 ====================
# 模型选择：local_sd（本地StableDiffusion）/ commercial_api（商用API，如文心一格）
TEXT2IMAGE_MODE = "commercial_api"  # 新手推荐先用commercial_api

# 本地StableDiffusion参数
SD_MODEL_NAME = "runwayml/stable-diffusion-v1-5"
SD_DEVICE = "cuda"  # cpu/cuda，无GPU改cpu
SD_INFERENCE_STEPS = 30  # 推理步数，越小越快

# 商用API参数（以百度文心一格为例，需自行申请API Key）
WENXIN_API_KEY = "你的文心一格API Key"
WENXIN_SECRET_KEY = "你的文心一格Secret Key"
WENXIN_IMAGE_SIZE = "512x512"  # 固定尺寸适配图生3D

# ==================== 图生3D配置 ====================
# 模型选择：commercial_api（商用API，如阿里云）/ local_dreamfusion（本地DreamFusion）
IMAGE23D_MODE = "commercial_api"  # 新手优先用commercial_api

# 阿里云3D数字人生成API参数（需自行申请）
ALIYUN_3D_API_KEY = "你的阿里云3D API Key"
ALIYUN_3D_API_URL = "https://3d-digital-human.aliyuncs.com/generate"

# 本地DreamFusion参数
DREAMFUSION_PATH = "dreamfusion"  # DreamFusion本地路径
DREAMFUSION_ITERS = 2000  # 迭代次数
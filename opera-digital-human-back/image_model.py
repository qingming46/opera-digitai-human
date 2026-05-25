"""
图生3D模块：封装商用API和本地DreamFusion调用逻辑，对外提供统一接口
"""
import os
import requests
import subprocess
import trimesh
import config
from PIL import Image
import cv2
import numpy as np

class Image23D:
    def __init__(self):
        """初始化图生3D模型"""
        self.mode = config.IMAGE23D_MODE

    def _preprocess_image(self, input_path):
        """图片预处理：裁剪、去噪、增强对比度（突出戏剧特征）"""
        img = Image.open(input_path).convert("RGB")
        img = img.resize((512, 512), Image.Resampling.LANCZOS)
        # 转OpenCV去噪增强
        img_cv = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
        img_cv = cv2.GaussianBlur(img_cv, (3, 3), 0)
        img_cv = cv2.convertScaleAbs(img_cv, alpha=1.2, beta=10)
        # 保存预处理后图片
        img_processed = Image.fromarray(cv2.cvtColor(img_cv, cv2.COLOR_BGR2RGB))
        img_processed.save(config.OUTPUT_PROCESSED_IMAGE_PATH)
        print(f"图片预处理完成：{config.OUTPUT_PROCESSED_IMAGE_PATH}")
        return config.OUTPUT_PROCESSED_IMAGE_PATH

    def generate(self, image_path):
        """
        核心生成函数：输入图片路径，输出3D模型
        :param image_path: 文生图生成的图片路径
        :return: 3D模型文件路径
        """
        # 第一步：预处理图片
        processed_img_path = self._preprocess_image(image_path)

        if self.mode == "commercial_api":
            # 阿里云3D API调用（示例，需替换为实际接口）
            url = config.ALIYUN_3D_API_URL
            headers = {"Authorization": f"Bearer {config.ALIYUN_3D_API_KEY}"}
            files = {"image": open(processed_img_path, "rb")}
            data = {
                "style": "opera",  # 戏剧风格
                "feature_enhance": "true",  # 特征增强
                "output_format": "obj"  # 输出OBJ格式
            }
            try:
                response = requests.post(url, headers=headers, files=files, data=data)
                response.raise_for_status()
                # 保存3D模型
                with open(config.OUTPUT_3D_MODEL_PATH, "wb") as f:
                    f.write(response.content)
                print(f"阿里云3D API生成模型完成：{config.OUTPUT_3D_MODEL_PATH}")
                return config.OUTPUT_3D_MODEL_PATH
            except Exception as e:
                raise Exception(f"调用阿里云3D API失败：{e}")

        elif self.mode == "local_dreamfusion":
            # 本地DreamFusion调用
            if not os.path.exists(config.DREAMFUSION_PATH):
                raise Exception(f"未找到DreamFusion：{config.DREAMFUSION_PATH}")
            
            os.chdir(config.DREAMFUSION_PATH)
            cmd = [
                "python", "scripts/run.py",
                "--text", "戏剧人物3D模型，保留脸谱、戏服、表演姿态细节，特征增强",
                "--image", f"../{processed_img_path}",
                "--iters", str(config.DREAMFUSION_ITERS),
                "--save_mesh", "True",
                "--lambda_guidance", "10.0"
            ]
            try:
                subprocess.run(cmd, check=True)
                # 移动模型文件
                os.rename("output/mesh.obj", f"../{config.OUTPUT_3D_MODEL_PATH}")
                print(f"本地DreamFusion生成模型完成：{config.OUTPUT_3D_MODEL_PATH}")
                # 可视化3D模型
                mesh = trimesh.load(f"../{config.OUTPUT_3D_MODEL_PATH}")
                mesh.show()
                return f"../{config.OUTPUT_3D_MODEL_PATH}"
            except Exception as e:
                raise Exception(f"本地DreamFusion生成失败：{e}")

# 测试代码
if __name__ == "__main__":
    i23d = Image23D()
    i23d.generate(config.OUTPUT_IMAGE_PATH)
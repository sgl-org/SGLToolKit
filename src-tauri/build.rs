use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use zip::write::FileOptions;
use zip::{CompressionMethod, ZipWriter};

/// 设计器仿真需要的运行时资源（内置 TCC 编译器 + SGL 源码快照 + SDL2.dll）。
/// 构建期打成 zip 写入 OUT_DIR，由 lib.rs 通过 include_bytes! 嵌入 exe，
/// 运行时释放到临时目录，因此最终用户无需安装 gcc / MinGW / CMake / make，
/// 也不需要额外携带源码目录。
fn main() {
    tauri_build::build();

    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let root = manifest.parent().unwrap_or(&manifest).to_path_buf();
    let out_path = PathBuf::from(std::env::var("OUT_DIR").expect("OUT_DIR 未设置"))
        .join("designer_runtime.zip");

    // cargo 会监听这些目录，源码或 TCC 工具变化后自动重新生成压缩包
    for dir in [manifest.join("tcc"), root.join("sgl_src"), root.join("sgl_port")] {
        println!("cargo:rerun-if-changed={}", dir.display());
    }

    let file = File::create(&out_path).expect("无法创建 designer_runtime.zip");
    let mut zip = ZipWriter::new(file);

    // tcc/ -> tcc/：TinyCC 0.9.27 win64（tcc.exe 需要同目录下的 lib/ 与 include/）
    add_tree(&mut zip, &manifest.join("tcc"), "tcc", &[]).expect("打包 tcc 失败");
    // ../sgl_src/ -> sgl/sgl_src/：跳过体积巨大的示例图片，编译不会用到
    add_tree(&mut zip, &root.join("sgl_src"), "sgl/sgl_src", &["sgl_examples/"])
        .expect("打包 sgl_src 失败");
    // ../sgl_port/ -> sgl/sgl_port/：跳过 gcc 专用的导入库，TCC 用 -impdef 生成
    add_tree(&mut zip, &root.join("sgl_port"), "sgl/sgl_port", &["sdl/lib/"])
        .expect("打包 sgl_port 失败");

    zip.finish().expect("写入 designer_runtime.zip 失败");
}

fn collect_files(dir: &Path, out: &mut Vec<PathBuf>, skip: &[&str]) -> io::Result<()> {
    for entry in fs::read_dir(dir)? {
        let path = entry?.path();
        let normalized = path.to_string_lossy().replace('\\', "/");
        if skip.iter().any(|part| normalized.contains(part)) {
            continue;
        }
        if path.is_dir() {
            collect_files(&path, out, skip)?;
        } else {
            out.push(path);
        }
    }
    Ok(())
}

fn add_tree(zip: &mut ZipWriter<File>, src: &Path, prefix: &str, skip: &[&str]) -> io::Result<()> {
    if !src.is_dir() {
        return Ok(());
    }
    // 固定时间戳让 zip 内容可复现：同一份源码构建出的 exe 不会反复触发运行时释放
    let options = FileOptions::default()
        .compression_method(CompressionMethod::Deflated)
        .last_modified_time(
            zip::DateTime::from_date_and_time(2000, 1, 1, 0, 0, 0)
                .expect("zip 时间戳无效"),
        );
    let mut files = Vec::new();
    collect_files(src, &mut files, skip)?;
    files.sort();
    for path in files {
        let rel = path.strip_prefix(src).unwrap_or(&path);
        let name = format!("{}/{}", prefix, rel.to_string_lossy().replace('\\', "/"));
        zip.start_file(name, options)?;
        zip.write_all(&fs::read(&path)?)?;
    }
    Ok(())
}
